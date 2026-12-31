import type { CanActivate, ExecutionContext } from "@nestjs/common";
import { Injectable, UnauthorizedException } from "@nestjs/common";
import type { Request } from "express";
// biome-ignore lint/style/useImportType: Nest DI
import { UsersService } from "../users/users.service";
// biome-ignore lint/style/useImportType: Nest DI
import { AuthService } from "./auth.service";

export type OwnerRequest = Request & { ownerId?: string };

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly auth: AuthService,
    private readonly users: UsersService
  ) {}

  async canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<OwnerRequest>();
    const header = request.headers.authorization;
    if (!(header?.startsWith("Bearer ") && header.slice(7))) {
      throw new UnauthorizedException("A bearer token is required");
    }
    const subject = await this.auth.verify(header.slice(7));
    request.ownerId = await this.users.resolveOwner(subject);
    return true;
  }
}
