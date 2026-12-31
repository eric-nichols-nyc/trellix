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
// biome-ignore lint/style/useImportType: Nest DI needs ChecklistsService as a runtime constructor token
import { ChecklistsService } from "./checklists.service";
// biome-ignore lint/style/useImportType: ValidationPipe needs the class at runtime for @Body() metadata
import { UpdateChecklistDto } from "./dto/update-checklist.dto";

@Controller("checklists")
export class ChecklistsController {
  constructor(private readonly checklistsService: ChecklistsService) {}

  @Get(":id")
  @UseGuards(AuthGuard)
  findOne(@Param("id") id: string, @CurrentUser() userId: string) {
    return this.checklistsService.findOneForUser(id, userId);
  }

  @Patch(":id")
  @UseGuards(AuthGuard)
  update(
    @Param("id") id: string,
    @Body() body: UpdateChecklistDto,
    @CurrentUser() userId: string
  ) {
    return this.checklistsService.updateForUser(id, userId, body);
  }

  @Delete(":id")
  @UseGuards(AuthGuard)
  remove(@Param("id") id: string, @CurrentUser() userId: string) {
    return this.checklistsService.removeForUser(id, userId);
  }
}
