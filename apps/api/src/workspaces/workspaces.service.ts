import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { guardConnectedCascade } from "../boards/roadmap-connection";
// biome-ignore lint/style/useImportType: value import needed so PrismaService type includes PrismaClient (.workspace)
import { PrismaService } from "../prisma/prisma.service";
import { allocateUniqueWorkspaceShortLink } from "./allocate-workspace-short-link";
import type { UpdateWorkspaceDto } from "./dto/update-workspace.dto";
import type { CreateWorkspaceInput } from "./schemas/create-workspace.schema";

@Injectable()
export class WorkspacesService {
  constructor(private readonly prisma: PrismaService) {}

  findAll(ownerId: string) {
    return this.prisma.workspace.findMany({
      where: { ownerId },
      orderBy: { createdAt: "desc" },
      include: { boards: true },
    });
  }

  findByOwnerId(ownerId: string) {
    return this.prisma.workspace.findMany({
      where: { ownerId },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        ownerId: true,
        name: true,
        shortLink: true,
        description: true,
      },
    });
  }

  async findOne(workspaceKey: string, ownerId: string) {
    const workspace = await this.prisma.workspace.findFirst({
      where: {
        ownerId,
        OR: [{ id: workspaceKey }, { shortLink: workspaceKey }],
      },
      include: { boards: true },
    });
    if (!workspace) {
      throw new NotFoundException(`Workspace ${workspaceKey} not found`);
    }
    return workspace;
  }

  async create(data: CreateWorkspaceInput & { ownerId: string }) {
    const resolvedShortLink =
      data.shortLink ?? (await allocateUniqueWorkspaceShortLink(this.prisma));
    return this.prisma.workspace.create({
      data: {
        name: data.name,
        description: data.description ?? null,
        shortLink: resolvedShortLink,
        ownerId: data.ownerId,
      },
    });
  }

  async updateForOwner(ownerId: string, id: string, data: UpdateWorkspaceDto) {
    const existing = await this.prisma.workspace.findFirst({
      where: { id, ownerId },
    });
    if (!existing) {
      throw new NotFoundException(`Workspace ${id} not found`);
    }

    const patch: {
      name?: string;
      description?: string | null;
      shortLink?: string | null;
    } = {};

    if (data.name !== undefined) {
      const trimmed = data.name.trim();
      if (trimmed === "") {
        throw new BadRequestException("Name cannot be empty");
      }
      patch.name = trimmed;
    }

    if (data.description !== undefined) {
      if (data.description === null) {
        patch.description = null;
      } else {
        const trimmed = data.description.trim();
        patch.description = trimmed === "" ? null : trimmed;
      }
    }

    if (data.shortLink !== undefined) {
      patch.shortLink = data.shortLink.trim();
    }

    if (Object.keys(patch).length === 0) {
      return existing;
    }

    return this.prisma.workspace.update({
      where: { id, ownerId },
      data: patch,
    });
  }

  async remove(id: string, ownerId: string) {
    const installed = await this.prisma.hasRoadmaps();
    return this.prisma.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<{ id: string }[]>`
        SELECT id FROM "Workspace" WHERE id = ${id} AND "ownerId" = ${ownerId} FOR UPDATE`;
      if (!rows.length) {
        throw new NotFoundException("Workspace not found");
      }
      if (installed) {
        await guardConnectedCascade(tx, { workspaceId: id });
      }
      return tx.workspace.delete({ where: { id, ownerId } });
    });
  }
}
