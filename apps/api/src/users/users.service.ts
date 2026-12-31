import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { guardConnectedCascade } from "../boards/roadmap-connection";
// biome-ignore lint/style/useImportType: Nest DI
import { PrismaService } from "../prisma/prisma.service";
import { allocateUniqueWorkspaceShortLink } from "../workspaces/allocate-workspace-short-link";

const WHITESPACE = /\s+/;

type Identity = {
  email: string;
  name: string;
  image: string | null;
  ownerId: string | null;
};

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async resolveOwner(subject: string) {
    // Check live membership even for a correctly signed token issued before deletion.
    const [identity] = await this.prisma.$queryRaw<Identity[]>`
      SELECT a.email, a.name, a.image, u.id AS "ownerId"
      FROM neon_auth."user" a LEFT JOIN "User" u ON u."authUserId" = a.id
      WHERE a.id = ${subject}::uuid AND a.banned IS NOT TRUE`;
    if (!identity) {
      throw new UnauthorizedException("Inactive account");
    }
    if (identity.ownerId) {
      return identity.ownerId;
    }
    return this.provision(subject, identity);
  }

  private provision(subject: string, identity: Identity) {
    return this.prisma.$transaction(async (tx) => {
      // Concurrent loaders for one new identity serialize on its row.
      const locked = await tx.$queryRaw<{ id: string }[]>`
        SELECT id FROM neon_auth."user" WHERE id = ${subject}::uuid
          AND email = ${identity.email} AND banned IS NOT TRUE FOR UPDATE`;
      if (!locked.length) {
        throw new UnauthorizedException();
      }
      const linked = await tx.user.findUnique({
        where: { authUserId: subject },
      });
      if (linked) {
        return linked.id;
      }
      const email = identity.email.trim().toLowerCase();
      const existing = await tx.user.findFirst({
        where: { email: { equals: email, mode: "insensitive" } },
      });
      if (existing) {
        throw new ConflictException(
          "This email is already in use. No workspace was changed."
        );
      }
      const [firstName, ...rest] = identity.name.trim().split(WHITESPACE);
      const created = await tx.user.create({
        data: {
          authUserId: subject,
          email,
          firstName: firstName || null,
          lastName: rest.join(" ") || null,
          imageUrl: identity.image,
          workspaces: {
            create: {
              name: "My workspace",
              shortLink: await allocateUniqueWorkspaceShortLink(tx),
            },
          },
        },
        select: { id: true },
      });
      return created.id;
    });
  }

  findWithWorkspaces(id: string) {
    return this.prisma.user.findUniqueOrThrow({
      where: { id },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        imageUrl: true,
        workspaces: { orderBy: { createdAt: "desc" } },
      },
    });
  }

  async deleteAccount(id: string) {
    const installed = await this.prisma.hasRoadmaps();
    // Both records share this database. Roll back project removal if the identity cannot be removed.
    return this.prisma.$transaction(async (tx) => {
      if (installed) {
        // Block concurrent child inserts until the cascade check and delete finish.
        await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${id} FOR UPDATE`;
        await guardConnectedCascade(tx, {
          OR: [{ userId: id }, { workspace: { ownerId: id } }],
        });
      }
      const owner = await tx.user.findUnique({
        where: { id },
        select: { authUserId: true },
      });
      if (!owner?.authUserId) {
        throw new UnauthorizedException();
      }
      const removed =
        await tx.$executeRaw`DELETE FROM neon_auth."user" WHERE id = ${owner.authUserId}::uuid`;
      if (removed !== 1) {
        throw new ConflictException("Account could not be removed");
      }
      await tx.user.delete({ where: { id, authUserId: owner.authUserId } });
      return { ok: true, deletedUserId: id };
    });
  }
}
