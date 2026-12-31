import {
  Body,
  Controller,
  Get,
  HttpException,
  Post,
  Res,
  UseGuards,
} from "@nestjs/common";
import type { Response } from "express";
import { AuthGuard } from "../auth/auth.guard";
import { CurrentUser } from "../auth/current-user.decorator";
import { ZodValidationPipe } from "../common/pipes/zod-validation.pipe";
import { type PlanningRequest, requestSchema } from "./planning.schema";
// biome-ignore lint/style/useImportType: Nest DI
import { PlanningService } from "./planning.service";
import { availability } from "./planning-budget";

@Controller("planning")
@UseGuards(AuthGuard)
export class PlanningController {
  constructor(private readonly planning: PlanningService) {}
  @Get("availability")
  available(@CurrentUser() ownerId: string) {
    return availability(ownerId);
  }

  @Post("runs")
  async run(
    @Body(new ZodValidationPipe(requestSchema)) body: PlanningRequest,
    @CurrentUser() ownerId: string,
    @Res() res: Response
  ) {
    const disconnected = new AbortController();
    res.once("close", () => disconnected.abort());
    const signal = AbortSignal.any([
      disconnected.signal,
      AbortSignal.timeout(90_000),
    ]);
    res.status(200).set({
      "Content-Type": "application/x-ndjson",
      "Cache-Control": "no-store, no-transform",
      "X-Accel-Buffering": "no",
    });
    const send = (event: unknown) => {
      if (!(res.destroyed || res.writableEnded)) {
        res.write(`${JSON.stringify(event)}\n`);
      }
    };
    try {
      const result = await this.planning.execute(
        ownerId,
        body,
        signal,
        (activity) => send({ type: "progress", activity })
      );
      send(result);
    } catch (error) {
      if (disconnected.signal.aborted) {
        return;
      }
      if (!res.headersSent && error instanceof HttpException) {
        res.status(error.getStatus());
      }
      let message = "Planning failed. Retry or create a board manually.";
      if (error instanceof HttpException) {
        message = error.message;
      }
      if (signal.aborted) {
        message = "Planning timed out. Please retry.";
      }
      send({ type: "error", message });
    } finally {
      res.end();
    }
  }
}
