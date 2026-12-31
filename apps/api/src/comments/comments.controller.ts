import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  UseGuards,
} from "@nestjs/common";
import { AuthGuard } from "../auth/auth.guard";
import { CurrentUser } from "../auth/current-user.decorator";
// biome-ignore lint/style/useImportType: Nest DI needs CommentsService as a runtime constructor token
import { CommentsService } from "./comments.service";
// biome-ignore lint/style/useImportType: ValidationPipe needs the class at runtime for @Body() metadata
import { UpdateCommentDto } from "./dto/update-comment.dto";

@Controller("comments")
export class CommentsController {
  constructor(private readonly commentsService: CommentsService) {}

  @Get(":id")
  @UseGuards(AuthGuard)
  findOne(@Param("id") id: string, @CurrentUser() userId: string) {
    return this.commentsService.findOneForUser(id, userId);
  }

  @Patch(":id")
  @UseGuards(AuthGuard)
  update(
    @Param("id") id: string,
    @Body() body: UpdateCommentDto,
    @CurrentUser() userId: string
  ) {
    return this.commentsService.updateForUser(id, userId, body);
  }

  @Delete(":id")
  @UseGuards(AuthGuard)
  remove(@Param("id") id: string, @CurrentUser() userId: string) {
    return this.commentsService.removeForUser(id, userId);
  }
}
