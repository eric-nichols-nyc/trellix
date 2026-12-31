import { Body, Controller, Get, Param, Post, UseGuards } from "@nestjs/common";
import { AuthGuard } from "../auth/auth.guard";
import { CurrentUser } from "../auth/current-user.decorator";
import { ZodValidationPipe } from "../common/pipes/zod-validation.pipe";
// biome-ignore lint/style/useImportType: Nest DI needs CommentsService as a runtime constructor token
import { CommentsService } from "./comments.service";
import type { CreateCommentInput } from "./schemas/create-comment.schema";
import { createCommentSchema } from "./schemas/create-comment.schema";

@Controller("cards/:cardId/comments")
export class CardCommentsController {
  constructor(private readonly commentsService: CommentsService) {}

  @Get()
  @UseGuards(AuthGuard)
  findByCard(@Param("cardId") cardId: string, @CurrentUser() userId: string) {
    return this.commentsService.findByCardForUser(cardId, userId);
  }

  @Post()
  @UseGuards(AuthGuard)
  create(
    @Param("cardId") cardId: string,
    @Body(new ZodValidationPipe(createCommentSchema)) body: CreateCommentInput,
    @CurrentUser() userId: string
  ) {
    return this.commentsService.createForUser(cardId, userId, body);
  }
}
