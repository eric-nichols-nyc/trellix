import { Global, Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { UsersModule } from "../users/users.module";
import { AuthGuard } from "./auth.guard";
import { AuthService } from "./auth.service";

@Global()
@Module({
  imports: [ConfigModule, UsersModule],
  providers: [AuthService, AuthGuard],
  // Re-export UsersModule so feature modules can inject UsersService without importing UsersModule.
  exports: [AuthService, AuthGuard, UsersModule],
})
export class AuthModule {}
