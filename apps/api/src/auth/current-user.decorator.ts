import {
  createParamDecorator,
  type ExecutionContext,
  UnauthorizedException,
} from "@nestjs/common";
import type { OwnerRequest } from "./auth.guard";

/** The application owner UUID, never the external login subject. */
export const CurrentUser = createParamDecorator(
  (_: unknown, ctx: ExecutionContext) => {
    const id = ctx.switchToHttp().getRequest<OwnerRequest>().ownerId;
    if (!id) {
      throw new UnauthorizedException();
    }
    return id;
  }
);
