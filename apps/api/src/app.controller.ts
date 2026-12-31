import { Controller, Delete, Get, Header, UseGuards } from "@nestjs/common";
// biome-ignore lint/style/useImportType: Nest DI needs AppService for constructor injection
import { AppService } from "./app.service";
import { AuthGuard } from "./auth/auth.guard";
import { CurrentUser } from "./auth/current-user.decorator";
// biome-ignore lint/style/useImportType: Nest DI needs the UsersService class reference
import { UsersService } from "./users/users.service";

@Controller()
export class AppController {
  constructor(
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
