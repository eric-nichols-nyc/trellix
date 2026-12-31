import { Body, Controller, Get, Param, Post, UseGuards } from "@nestjs/common";
import { AuthGuard } from "../auth/auth.guard";
import { CurrentUser } from "../auth/current-user.decorator";
import { ZodValidationPipe } from "../common/pipes/zod-validation.pipe";
// biome-ignore lint/style/useImportType: Nest DI needs ChecklistsService as a runtime constructor token
import { ChecklistsService } from "./checklists.service";
import type { CreateChecklistInput } from "./schemas/create-checklist.schema";
import { createChecklistSchema } from "./schemas/create-checklist.schema";

@Controller("cards/:cardId/checklists")
export class CardChecklistsController {
  constructor(private readonly checklistsService: ChecklistsService) {}

  @Get()
  @UseGuards(AuthGuard)
  findByCard(@Param("cardId") cardId: string, @CurrentUser() userId: string) {
    return this.checklistsService.findByCardForUser(cardId, userId);
  }

  @Post()
  @UseGuards(AuthGuard)
  create(
    @Param("cardId") cardId: string,
    @Body(new ZodValidationPipe(createChecklistSchema))
    body: CreateChecklistInput,
    @CurrentUser() userId: string
  ) {
    return this.checklistsService.createForUser(cardId, userId, body);
  }
}
