import { Injectable, NotFoundException } from "@nestjs/common";
import { editableBoard } from "../boards/roadmap-connection";
// biome-ignore lint/style/useImportType: value import needed for PrismaService delegate types
import { PrismaService } from "../prisma/prisma.service";
import type { UpdateListDto } from "./dto/update-list.dto";
import type { CreateListInput } from "./schemas/create-list.schema";

@Injectable()
export class ListsService {
  constructor(private readonly prisma: PrismaService) {}

  findByBoardForUser(boardId: string, userId: string) {
    return this.prisma.list.findMany({
      where: { boardId, closed: false, board: { userId } },
      orderBy: { pos: "asc" },
      include: { cards: { where: { closed: false }, orderBy: { pos: "asc" } } },
    });
  }

  async createForUser(boardId: string, userId: string, data: CreateListInput) {
    const board = await this.prisma.board.findFirst({
      where: { id: boardId, ...(await editableBoard(this.prisma, userId)) },
    });
    if (!board) {
      throw new NotFoundException(`Board ${boardId} not found`);
    }
    const pos = data.pos ?? Date.now();
    return this.prisma.list.create({
      data: {
        name: data.name,
        pos,
        closed: data.closed ?? false,
        boardId,
      },
    });
  }

  findOneForUser(id: string, userId: string) {
    return this.prisma.list.findFirstOrThrow({
      where: { id, board: { userId } },
      include: {
        board: true,
        cards: { where: { closed: false }, orderBy: { pos: "asc" } },
      },
    });
  }

  async updateForUser(id: string, userId: string, data: UpdateListDto) {
    const list = await this.prisma.list.findFirst({
      where: { id, board: await editableBoard(this.prisma, userId) },
      select: { id: true },
    });
    if (!list) {
      throw new NotFoundException(`List ${id} not found`);
    }
    return this.prisma.list.update({
      where: { id: list.id },
      data,
    });
  }

  async removeForUser(id: string, userId: string) {
    const deleted = await this.prisma.list.deleteMany({
      where: { id, board: await editableBoard(this.prisma, userId) },
    });
    if (deleted.count === 0) {
      throw new NotFoundException(`List ${id} not found`);
    }
    return { id, deleted: true };
  }
}
