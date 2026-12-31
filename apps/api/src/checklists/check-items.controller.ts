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
// biome-ignore lint/style/useImportType: Nest DI needs CheckItemsService as a runtime constructor token
import { CheckItemsService } from "./check-items.service";
// biome-ignore lint/style/useImportType: ValidationPipe needs the class at runtime for @Body() metadata
import { UpdateCheckItemDto } from "./dto/update-check-item.dto";

/** Flat resource for a single checklist item (avoids route clashes with `lists`). */
@Controller("checklist-items")
export class CheckItemsController {
  constructor(private readonly checkItemsService: CheckItemsService) {}

  @Get(":id")
  @UseGuards(AuthGuard)
  findOne(@Param("id") id: string, @CurrentUser() userId: string) {
    return this.checkItemsService.findOneForUser(id, userId);
  }

  @Patch(":id")
  @UseGuards(AuthGuard)
  update(
    @Param("id") id: string,
    @Body() body: UpdateCheckItemDto,
    @CurrentUser() userId: string
  ) {
    return this.checkItemsService.updateForUser(id, userId, body);
  }

  @Delete(":id")
  @UseGuards(AuthGuard)
  remove(@Param("id") id: string, @CurrentUser() userId: string) {
    return this.checkItemsService.removeForUser(id, userId);
  }
}
