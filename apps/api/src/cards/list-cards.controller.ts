import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from "@nestjs/common";
import {
  type ReorderListCardsInput,
  reorderListCardsSchema,
} from "@repo/schemas";
import { AuthGuard } from "../auth/auth.guard";
import { CurrentUser } from "../auth/current-user.decorator";
import { ZodValidationPipe } from "../common/pipes/zod-validation.pipe";
// biome-ignore lint/style/useImportType: Nest DI needs CardsService as a runtime constructor token
import { CardsService } from "./cards.service";
import type { CreateCardInput } from "./schemas/create-card.schema";
import { createCardSchema } from "./schemas/create-card.schema";

@Controller("lists/:listId/cards")
export class ListCardsController {
  constructor(private readonly cardsService: CardsService) {}

  @Get()
  @UseGuards(AuthGuard)
  findByList(@Param("listId") listId: string, @CurrentUser() userId: string) {
    return this.cardsService.findByListForUser(listId, userId);
  }

  @Post()
  @UseGuards(AuthGuard)
  create(
    @Param("listId") listId: string,
    @Body(new ZodValidationPipe(createCardSchema)) body: CreateCardInput,
    @CurrentUser() userId: string
  ) {
    return this.cardsService.createForUser(listId, userId, body);
  }

  @Patch("positions")
  @UseGuards(AuthGuard)
  reorder(
    @Param("listId") listId: string,
    @Body(new ZodValidationPipe(reorderListCardsSchema))
    body: ReorderListCardsInput,
    @CurrentUser() userId: string
  ) {
    return this.cardsService.setListCardOrderForUser(
      listId,
      userId,
      body.cardIds
    );
  }
}
