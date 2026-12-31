import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from "@nestjs/common";
import { AuthGuard } from "../auth/auth.guard";
import { CurrentUser } from "../auth/current-user.decorator";
import { ZodValidationPipe } from "../common/pipes/zod-validation.pipe";
// biome-ignore lint/style/useImportType: DTO classes required at runtime for ValidationPipe metadata
import { CreateWorkspaceDto } from "./dto/create-workspace.dto";
// biome-ignore lint/style/useImportType: ValidationPipe needs the class at runtime for @Body() metadata
import { UpdateWorkspaceDto } from "./dto/update-workspace.dto";
import { createWorkspaceSchema } from "./schemas/create-workspace.schema";
// biome-ignore lint/style/useImportType: Nest DI needs the WorkspacesService class reference
import { WorkspacesService } from "./workspaces.service";

@Controller("workspaces")
@UseGuards(AuthGuard)
export class WorkspacesController {
  constructor(private readonly workspacesService: WorkspacesService) {}

  @Get()
  findAll(@CurrentUser() userId: string) {
    return this.workspacesService.findAll(userId);
  }

  @Get("mine")
  findMine(@CurrentUser() userId: string) {
    return this.workspacesService.findByOwnerId(userId);
  }

  @Get(":id")
  findOne(@Param("id") id: string, @CurrentUser() userId: string) {
    return this.workspacesService.findOne(id, userId);
  }

  @Post()
  create(
    @Body(new ZodValidationPipe(createWorkspaceSchema))
    body: CreateWorkspaceDto,
    @CurrentUser() userId: string
  ) {
    return this.workspacesService.create({ ...body, ownerId: userId });
  }

  @Patch(":id")
  update(
    @Param("id") id: string,
    @Body() body: UpdateWorkspaceDto,
    @CurrentUser() userId: string
  ) {
    return this.workspacesService.updateForOwner(userId, id, body);
  }

  @Delete(":id")
  remove(@Param("id") id: string, @CurrentUser() userId: string) {
    return this.workspacesService.remove(id, userId);
  }
}
