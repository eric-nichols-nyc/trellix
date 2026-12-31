import { Controller, Get, UseGuards } from "@nestjs/common";
import { AuthGuard } from "../../auth/auth.guard";
import { listBoardTemplateCatalog } from "./registry";

@Controller("board-templates")
export class BoardTemplatesController {
  @Get()
  @UseGuards(AuthGuard)
  list() {
    return listBoardTemplateCatalog();
  }
}
