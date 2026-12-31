import {
  Body,
  type CanActivate,
  Controller,
  type ExecutionContext,
  HttpCode,
  NotFoundException,
  Param,
  Post,
  UseGuards,
} from "@nestjs/common";
import type { Request } from "express";
import type { z } from "zod";
import { AuthGuard } from "../auth/auth.guard";
import { CurrentUser } from "../auth/current-user.decorator";
import { ZodValidationPipe } from "../common/pipes/zod-validation.pipe";
// biome-ignore lint/style/useImportType: Nest constructor injection
import { BoardsService } from "./boards.service";

import {
  roadmapConnectionSchema,
  roadmapImportSchema,
  roadmapSyncSchema,
  roadmapTrial,
} from "./roadmap-connection";

const localHost = /^(localhost|127\.0\.0\.1|\[::1\]):\d+$/;
const loopbackAddresses = new Set(["127.0.0.1", "::1", "::ffff:127.0.0.1"]);

// Check the direct socket, not forwarded headers. Never enable this on hosted APIs.
export class LocalImportGuard implements CanActivate {
  canActivate(context: ExecutionContext) {
    const req = context.switchToHttp().getRequest<Request>();
    const origin = process.env.TRELLIX_LOCAL_ROADMAP_ORIGIN;
    if (
      process.env.NODE_ENV !== "development" ||
      process.env.VERCEL ||
      !origin ||
      origin !== process.env.APP_ORIGIN ||
      req.headers.origin !== origin ||
      !origin.startsWith("http://") ||
      !localHost.test(origin.slice(7)) ||
      !localHost.test(req.headers.host ?? "") ||
      !loopbackAddresses.has(req.socket.remoteAddress ?? "")
    ) {
      throw new NotFoundException();
    }
    return true;
  }
}

@Controller("roadmaps")
@UseGuards(LocalImportGuard, AuthGuard)
export class RoadmapImportController {
  constructor(private readonly boards: BoardsService) {}

  @Post("connect")
  connect(
    @CurrentUser() userId: string,
    @Body(new ZodValidationPipe(roadmapConnectionSchema)) body: z.infer<
      typeof roadmapConnectionSchema
    >
  ) {
    if (!roadmapTrial()) {
      throw new NotFoundException();
    }
    return this.boards.connectRoadmap(userId, body);
  }

  @Post(":id/sync")
  @HttpCode(200)
  sync(
    @Param("id") boardId: string,
    @CurrentUser() userId: string,
    @Body(new ZodValidationPipe(roadmapSyncSchema)) body: z.infer<
      typeof roadmapSyncSchema
    >
  ) {
    if (!roadmapTrial()) {
      throw new NotFoundException();
    }
    return this.boards.syncRoadmap(boardId, userId, body);
  }

  @Post("import")
  async create(
    @CurrentUser() userId: string,
    @Body(new ZodValidationPipe(roadmapImportSchema)) body: z.infer<
      typeof roadmapImportSchema
    >
  ) {
    const { lists, ...input } = body;
    const { id, shortLink } = await this.boards.createForUser(
      {
        ...input,
        userId,
        backgroundColor: "#165884",
        backgroundBrightness: "dark",
      },
      lists
    );
    return { id, shortLink };
  }
}
