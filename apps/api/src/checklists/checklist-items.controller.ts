import { Body, Controller, Get, Param, Post, UseGuards } from "@nestjs/common";
import { AuthGuard } from "../auth/auth.guard";
import { CurrentUser } from "../auth/current-user.decorator";
import { ZodValidationPipe } from "../common/pipes/zod-validation.pipe";
// biome-ignore lint/style/useImportType: Nest DI needs CheckItemsService as a runtime constructor token
import { CheckItemsService } from "./check-items.service";
import type { CreateCheckItemInput } from "./schemas/create-check-item.schema";
import { createCheckItemSchema } from "./schemas/create-check-item.schema";

@Controller("checklists/:checklistId/items")
export class ChecklistItemsController {
  constructor(private readonly checkItemsService: CheckItemsService) {}

  @Get()
  @UseGuards(AuthGuard)
  findByChecklist(
    @Param("checklistId") checklistId: string,
    @CurrentUser() userId: string
  ) {
    return this.checkItemsService.findByChecklistForUser(checklistId, userId);
  }

  @Post()
  @UseGuards(AuthGuard)
  create(
    @Param("checklistId") checklistId: string,
    @Body(new ZodValidationPipe(createCheckItemSchema))
    body: CreateCheckItemInput,
    @CurrentUser() userId: string
  ) {
    return this.checkItemsService.createForUser(checklistId, userId, body);
  }
}
