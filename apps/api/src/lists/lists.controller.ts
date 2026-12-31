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
// biome-ignore lint/style/useImportType: ValidationPipe needs the class at runtime for @Body() metadata
import { UpdateListDto } from "./dto/update-list.dto";
// biome-ignore lint/style/useImportType: Nest DI needs ListsService as a runtime constructor token
import { ListsService } from "./lists.service";

@Controller("lists")
export class ListsController {
  constructor(private readonly listsService: ListsService) {}

  @Get(":id")
  @UseGuards(AuthGuard)
  findOne(@Param("id") id: string, @CurrentUser() userId: string) {
    return this.listsService.findOneForUser(id, userId);
  }

  @Patch(":id")
  @UseGuards(AuthGuard)
  update(
    @Param("id") id: string,
    @Body() body: UpdateListDto,
    @CurrentUser() userId: string
  ) {
    return this.listsService.updateForUser(id, userId, body);
  }

  @Delete(":id")
  @UseGuards(AuthGuard)
  remove(@Param("id") id: string, @CurrentUser() userId: string) {
    return this.listsService.removeForUser(id, userId);
  }
}
