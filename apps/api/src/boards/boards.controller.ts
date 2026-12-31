import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from "@nestjs/common";
import { AuthGuard } from "../auth/auth.guard";
import { CurrentUser } from "../auth/current-user.decorator";
import { ZodValidationPipe } from "../common/pipes/zod-validation.pipe";
// biome-ignore lint/style/useImportType: Nest DI needs the BoardsService class reference
import { BoardsService } from "./boards.service";
// biome-ignore lint/style/useImportType: DTO classes required at runtime for ValidationPipe metadata
import { CreateBoardDto } from "./dto/create-board.dto";
// biome-ignore lint/style/useImportType: DTO class required at runtime for ValidationPipe metadata
import { UpdateBoardDto } from "./dto/update-board.dto";
import { createBoardSchema } from "./schemas/create-board.schema";

@Controller("boards")
export class BoardsController {
  constructor(private readonly boardsService: BoardsService) {}

  @Get()
  @UseGuards(AuthGuard)
  findAll(@CurrentUser() userId: string) {
    return this.boardsService.findAllByUserId(userId);
  }

  @Get(":id")
  @UseGuards(AuthGuard)
  findOne(@Param("id") id: string, @CurrentUser() userId: string) {
    return this.boardsService.findOneForUser(id, userId);
  }

  @Get(":id/archive")
  @UseGuards(AuthGuard)
  archive(@Param("id") id: string, @CurrentUser() userId: string) {
    return this.boardsService.archivedItems(id, userId);
  }

  @Post()
  @UseGuards(AuthGuard)
  create(
    @Body(new ZodValidationPipe(createBoardSchema)) body: CreateBoardDto,
    @CurrentUser() userId: string
  ) {
    return this.boardsService.createForUser({ ...body, userId });
  }

  @Patch(":id")
  @UseGuards(AuthGuard)
  update(
    @Param("id") id: string,
    @Body() body: UpdateBoardDto,
    @CurrentUser() userId: string
  ) {
    return this.boardsService.updateForUser(id, userId, body);
  }

  @Delete(":id")
  @UseGuards(AuthGuard)
  remove(@Param("id") id: string, @CurrentUser() userId: string) {
    return this.boardsService.removeForUser(id, userId);
  }
}
