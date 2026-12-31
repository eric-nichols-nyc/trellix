import { basename } from "node:path";
import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from "@nestjs/common";
import type { CreateCardInput } from "@repo/schemas";
import type { Express } from "express";
import {
  editableBoard,
  roadmapBoardRead,
  roadmapItemRead,
} from "../boards/roadmap-connection";
import { randomShortLink } from "../common/short-link";
// biome-ignore lint/style/useImportType: value import needed for PrismaService delegate types
import { PrismaService } from "../prisma/prisma.service";
// biome-ignore lint/style/useImportType: Nest DI needs CloudinaryService
import { CloudinaryService } from "../uploads/cloudinary.service";
import type { UpdateCardDto } from "./dto/update-card.dto";

const schemePattern = /^[a-z][a-z0-9+.-]*:/i;
const webPattern = /^https?:\/\//i;
const wwwPrefix = /^www\./;
function normalizeHttpUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) {
    throw new BadRequestException("URL is required");
  }
  if (schemePattern.test(trimmed) && !webPattern.test(trimmed)) {
    throw new BadRequestException("Use an HTTP or HTTPS link");
  }
  const withScheme = webPattern.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(withScheme);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      throw new Error("Unsupported protocol");
    }
    return parsed.href;
  } catch {
    throw new BadRequestException("Invalid URL");
  }
}

function defaultNameForLinkUrl(normalizedUrl: string): string {
  try {
    const host = new URL(normalizedUrl).hostname.replace(wwwPrefix, "");
    return host.length > 0 ? host : "Link";
  } catch {
    return "Link";
  }
}

function createCardCoverRow(data: CreateCardInput): {
  coverColor: string | null;
  coverImage: string | null;
} {
  if (data.coverImage !== undefined) {
    return { coverImage: data.coverImage, coverColor: null };
  }
  if (data.coverColor !== undefined) {
    return { coverColor: data.coverColor, coverImage: null };
  }
  return { coverColor: null, coverImage: null };
}

/** When setting a non-empty image or color cover, clear the other kind (Trello-style). */
function applyCardCoverExclusivity(patch: UpdateCardDto): void {
  const img = patch.coverImage;
  const col = patch.coverColor;
  const imgActive = img !== undefined && img !== null && String(img).length > 0;
  const colActive = col !== undefined && col !== null && String(col).length > 0;
  if (imgActive && colActive) {
    patch.coverColor = null;
    return;
  }
  if (imgActive) {
    patch.coverColor = null;
  }
  if (colActive) {
    patch.coverImage = null;
  }
}

type CardOrder = { listId: string; cardIds: string[] };
function validateOrder(
  lists: { id: string; boardId: string; cards: { id: string }[] }[],
  orders: CardOrder[],
  source?: CardOrder
) {
  if (
    lists.length !== orders.length ||
    lists.some((l) => l.boardId !== lists[0].boardId)
  ) {
    throw new NotFoundException("Active lists on the same board required");
  }
  const remaining = new Set(lists.flatMap((l) => l.cards.map((c) => c.id)));
  const requested = orders.flatMap((o) => o.cardIds);
  if (
    requested.length !== remaining.size ||
    !requested.every((id) => remaining.delete(id))
  ) {
    throw new BadRequestException("Include every active card exactly once");
  }
  if (source) {
    const previous = new Set(
      lists.find((l) => l.id === source.listId)?.cards.map((c) => c.id)
    );
    if (
      previous.size !== source.cardIds.length + 1 ||
      source.cardIds.some((id) => !previous.has(id))
    ) {
      throw new BadRequestException("Move exactly one card from the source");
    }
  }
}

@Injectable()
export class CardsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cloudinaryService: CloudinaryService
  ) {}

  /** Picks a fresh `shortLink` not yet used by any card (retries on rare collisions). */
  private async allocateUniqueCardShortLink(): Promise<string> {
    for (let attempt = 0; attempt < 12; attempt++) {
      const candidate = randomShortLink();
      const taken = await this.prisma.card.findUnique({
        where: { shortLink: candidate },
        select: { id: true },
      });
      if (!taken) {
        return candidate;
      }
    }
    throw new InternalServerErrorException(
      "Could not allocate a unique card shortLink; try again."
    );
  }

  findByListForUser(listId: string, userId: string) {
    return this.prisma.card.findMany({
      where: {
        listId,
        closed: false,
        list: { closed: false },
        board: { userId },
      },
      orderBy: { pos: "asc" },
      include: {
        comments: { orderBy: { createdAt: "asc" } },
        checklists: {
          orderBy: { pos: "asc" },
          include: { items: { orderBy: { pos: "asc" } } },
        },
        labels: true,
      },
    });
  }

  // Trellix currently supports private, single-owner boards.
  private checkAssignee(
    assigneeId: string | null | undefined,
    ownerId: string
  ) {
    if (assigneeId && assigneeId !== ownerId) {
      throw new BadRequestException("Invalid assignee");
    }
  }

  async createForUser(listId: string, userId: string, data: CreateCardInput) {
    const list = await this.prisma.list.findFirst({
      where: {
        id: listId,
        closed: false,
        board: await editableBoard(this.prisma, userId),
      },
      select: { boardId: true },
    });
    if (!list) {
      throw new NotFoundException("List not found");
    }
    this.checkAssignee(data.assigneeId, userId);
    const pos = data.pos ?? Date.now();
    const covers = createCardCoverRow(data);
    const resolvedShortLink =
      data.shortLink ?? (await this.allocateUniqueCardShortLink());
    return this.prisma.card.create({
      data: {
        name: data.name,
        checklists: data.checklists && {
          create: data.checklists.map((group) => ({
            name: group.name,
            pos: group.pos,
            items: { create: group.items },
          })),
        },
        description: data.description ?? null,
        pos,
        closed: data.closed ?? false,
        completed: data.completed ?? false,
        dueDate: data.dueDate ?? null,
        listId,
        boardId: list.boardId,
        assigneeId: data.assigneeId ?? null,
        shortLink: resolvedShortLink,
        coverColor: covers.coverColor,
        coverImage: covers.coverImage,
      },
    });
  }

  async findOneForUser(cardKey: string, userId: string) {
    const installed = await this.prisma.hasRoadmaps();
    return this.prisma.card.findFirstOrThrow({
      where: {
        board: { userId },
        OR: [{ id: cardKey }, { shortLink: cardKey }],
      },
      include: {
        list: true,
        board: {
          include: {
            ...roadmapBoardRead(installed),
            lists: { where: { closed: false }, orderBy: { pos: "asc" } },
          },
        },
        comments: {
          orderBy: { createdAt: "asc" },
          include: {
            author: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                imageUrl: true,
                email: true,
              },
            },
          },
        },
        checklists: {
          orderBy: { pos: "asc" },
          include: {
            items: { ...roadmapItemRead(installed), orderBy: { pos: "asc" } },
          },
        },
        attachments: { orderBy: { pos: "asc" } },
        labels: true,
        assignee: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            imageUrl: true,
            email: true,
          },
        },
      },
    });
  }

  async updateForUser(cardKey: string, userId: string, data: UpdateCardDto) {
    // Cover changes are independent of the Markdown. A mixed patch must
    // pass the same ownership and edit checks as a structural edit.
    const coverOnly = Object.entries(data).every(
      ([key, value]) =>
        value === undefined || key === "coverImage" || key === "coverColor"
    );
    const board = coverOnly
      ? { userId }
      : await editableBoard(this.prisma, userId);
    const card = await this.prisma.card.findFirst({
      where: {
        board,
        OR: [{ id: cardKey }, { shortLink: cardKey }],
      },
      select: { id: true, boardId: true },
    });
    if (!card) {
      throw new NotFoundException(`Card ${cardKey} not found`);
    }
    if (data.listId) {
      const targetList = await this.prisma.list.findUnique({
        where: { id: data.listId, closed: false, board },
        select: { boardId: true },
      });
      if (!targetList) {
        throw new NotFoundException(`List ${data.listId} not found`);
      }
      if (targetList.boardId !== card.boardId) {
        throw new BadRequestException(
          "Cannot move card to a list on a different board"
        );
      }
    }
    this.checkAssignee(data.assigneeId, userId);
    const patch: UpdateCardDto = { ...data };
    applyCardCoverExclusivity(patch);
    return this.prisma.card.update({
      where: { id: card.id },
      data: patch,
    });
  }

  /** Only active cards participate. A two-list reorder transfers exactly one card. */
  async setListCardOrderForUser(
    listId: string,
    userId: string,
    cardIds: string[],
    source?: CardOrder
  ) {
    const board = await editableBoard(this.prisma, userId);
    const orders = [{ listId, cardIds }, ...(source ? [source] : [])];
    await this.prisma.$transaction(
      async (tx) => {
        const lists = await tx.list.findMany({
          where: {
            id: { in: orders.map((o) => o.listId) },
            closed: false,
            board,
          },
          select: {
            id: true,
            boardId: true,
            cards: { where: { closed: false }, select: { id: true } },
          },
        });
        validateOrder(lists, orders, source);
        for (const order of orders) {
          for (const [index, id] of order.cardIds.entries()) {
            await tx.card.update({
              where: { id },
              data: { listId: order.listId, pos: (index + 1) * 1000 },
            });
          }
        }
      },
      { isolationLevel: "Serializable" }
    );
    return this.findByListForUser(listId, userId);
  }

  private async resolveCardAndUploaderForAttachment(
    cardKey: string,
    userId: string
  ): Promise<{ cardId: string; uploadedById: string }> {
    const card = await this.prisma.card.findFirst({
      where: {
        board: { userId },
        OR: [{ id: cardKey }, { shortLink: cardKey }],
      },
      select: { id: true },
    });
    if (!card) {
      throw new NotFoundException(`Card ${cardKey} not found`);
    }

    return { cardId: card.id, uploadedById: userId };
  }

  async removeForUser(cardKey: string, userId: string) {
    const card = await this.prisma.card.findFirst({
      where: {
        board: await editableBoard(this.prisma, userId),
        OR: [{ id: cardKey }, { shortLink: cardKey }],
      },
      select: { id: true },
    });
    if (!card) {
      throw new NotFoundException(`Card ${cardKey} not found`);
    }
    await this.prisma.card.delete({ where: { id: card.id } });
    return { id: card.id, deleted: true };
  }

  /**
   * Uploads a file to Cloudinary and persists an `Attachment` on the card.
   * Caller must pass a Multer memory file (`buffer` set).
   * Optional `nameRaw` overrides the stored `name` (otherwise derived from the filename).
   */
  async addAttachmentFromUploadForUser(
    cardKey: string,
    userId: string,
    file: Express.Multer.File,
    nameRaw?: string
  ) {
    const { cardId, uploadedById } =
      await this.resolveCardAndUploaderForAttachment(cardKey, userId);

    const rawName = file.originalname?.trim();
    const safeName = (rawName ? basename(rawName) : "file").slice(0, 255);

    const trimmedDisplay = nameRaw?.trim();
    const resolvedName =
      trimmedDisplay && trimmedDisplay.length > 0
        ? trimmedDisplay.slice(0, 255)
        : safeName || "file";

    let secureUrl: string;
    try {
      const uploaded = await this.cloudinaryService.uploadAttachmentBuffer(
        file.buffer,
        file.mimetype
      );
      secureUrl = uploaded.secureUrl;
    } catch (err) {
      const message = err instanceof Error ? err.message : "Upload failed";
      throw new BadRequestException(message);
    }

    const agg = await this.prisma.attachment.aggregate({
      where: { cardId },
      _max: { pos: true },
    });
    const nextPos = agg._max.pos === null ? 65_536 : agg._max.pos + 65_536;

    return this.prisma.attachment.create({
      data: {
        name: resolvedName,
        url: secureUrl,
        cardId,
        uploadedById,
        mimeType: file.mimetype,
        sizeBytes: file.size,
        isUpload: true,
        pos: nextPos,
      },
    });
  }

  /**
   * Adds a link attachment (`isUpload: false`). `name` defaults from hostname when omitted.
   */
  async addAttachmentLinkForUser(
    cardKey: string,
    userId: string,
    urlRaw: string,
    nameRaw?: string
  ) {
    const { cardId, uploadedById } =
      await this.resolveCardAndUploaderForAttachment(cardKey, userId);

    const normalizedUrl = normalizeHttpUrl(urlRaw);
    const trimmedName = nameRaw?.trim();
    const resolvedName =
      trimmedName && trimmedName.length > 0
        ? trimmedName.slice(0, 255)
        : defaultNameForLinkUrl(normalizedUrl);

    const agg = await this.prisma.attachment.aggregate({
      where: { cardId },
      _max: { pos: true },
    });
    const nextPos = agg._max.pos === null ? 65_536 : agg._max.pos + 65_536;

    return this.prisma.attachment.create({
      data: {
        name: resolvedName,
        url: normalizedUrl,
        cardId,
        uploadedById,
        mimeType: null,
        sizeBytes: null,
        isUpload: false,
        pos: nextPos,
      },
    });
  }
}
