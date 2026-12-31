import {
  Controller,
  Delete,
  Get,
  Header,
  Headers,
  Post,
  UnauthorizedException,
  UseGuards,
} from "@nestjs/common";
// biome-ignore lint/style/useImportType: Nest DI needs AppService for constructor injection
import { AppService } from "./app.service";
import { AuthGuard } from "./auth/auth.guard";
// biome-ignore lint/style/useImportType: Nest DI
import { AuthService } from "./auth/auth.service";
import { CurrentUser } from "./auth/current-user.decorator";
// biome-ignore lint/style/useImportType: Nest DI needs the UsersService class reference
import { UsersService } from "./users/users.service";

@Controller()
export class AppController {
  constructor(
    private readonly auth: AuthService,
    private readonly appService: AppService,
    private readonly usersService: UsersService
  ) {}

  @Get()
  @Header("Content-Type", "text/html; charset=utf-8")
  getHello(): string {
    return this.appService.getHello();
  }

  @Get("health")
  getHealth(): { status: string } {
    return this.appService.getHealth();
  }

  // The regular guard provisions a user. Linking must authenticate both sessions first.
  @Post("users/link")
  async linkAccount(
    @Headers("authorization") header?: string,
    @Headers("x-legacy-session") previous?: string
  ) {
    if (!(header?.startsWith("Bearer ") && previous)) {
      throw new UnauthorizedException();
    }
    const subject = await this.auth.verify(header.slice(7));
    const legacyId = await this.auth.verifyLegacy(previous);
    return this.usersService.linkAccount(subject, legacyId);
  }

  @Get("users/me")
  @UseGuards(AuthGuard)
  getCurrentUser(@CurrentUser() userId: string) {
    return this.usersService.findWithWorkspaces(userId);
  }

  @Delete("users/me")
  @UseGuards(AuthGuard)
  deleteCurrentUser(@CurrentUser() userId: string) {
    return this.usersService.deleteAccount(userId);
  }
}
