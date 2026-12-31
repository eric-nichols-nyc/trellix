import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import type { Express } from "express";
import { memoryStorage } from "multer";
import { AuthGuard } from "../auth/auth.guard";
import { CurrentUser } from "../auth/current-user.decorator";
// biome-ignore lint/style/useImportType: Nest DI needs CardsService as a runtime constructor token
import { CardsService } from "./cards.service";
// biome-ignore lint/style/useImportType: ValidationPipe needs the class at runtime for @Body() metadata
import { CreateAttachmentLinkDto } from "./dto/create-attachment-link.dto";
import { UpdateCardDto } from "./dto/update-card.dto";

const MAX_ATTACHMENT_UPLOAD_BYTES = 25 * 1024 * 1024;

@Controller("cards")
export class CardsController {
  constructor(private readonly cardsService: CardsService) {}

  @Post(":id/attachments/link")
  @UseGuards(AuthGuard)
  createAttachmentLink(
    @Param("id") cardKey: string,
    @Body() body: CreateAttachmentLinkDto,
    @CurrentUser() userId: string
  ) {
    return this.cardsService.addAttachmentLinkForUser(
      cardKey,
      userId,
      body.url,
      body.name
    );
  }

  @Post(":id/attachments")
  @UseGuards(AuthGuard)
  @UseInterceptors(
    FileInterceptor("file", {
      storage: memoryStorage(),
      limits: { fileSize: MAX_ATTACHMENT_UPLOAD_BYTES },
    })
  )
  async uploadAttachment(
    @Param("id") cardKey: string,
    @UploadedFile() file: Express.Multer.File | undefined,
    @Body("name") name: string | undefined,
    @CurrentUser() userId: string
  ) {
    if (!file?.buffer) {
      throw new BadRequestException(
        'Missing file: send multipart field "file"'
      );
    }
    return this.cardsService.addAttachmentFromUploadForUser(
      cardKey,
      userId,
      file,
      name
    );
  }

  @Get(":id")
  @UseGuards(AuthGuard)
  findOne(@Param("id") id: string, @CurrentUser() userId: string) {
    return this.cardsService.findOneForUser(id, userId);
  }

  @Patch(":id")
  @UseGuards(AuthGuard)
  update(
    @Param("id") id: string,
    @Body() body: UpdateCardDto,
    @CurrentUser() userId: string
  ) {
    return this.cardsService.updateForUser(id, userId, body);
  }

  @Delete(":id")
  @UseGuards(AuthGuard)
  remove(@Param("id") id: string, @CurrentUser() userId: string) {
    return this.cardsService.removeForUser(id, userId);
  }
}
