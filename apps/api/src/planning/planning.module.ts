import { Module } from "@nestjs/common";
import { BoardsModule } from "../boards/boards.module";
import { PlanningController } from "./planning.controller";
import { PlanningService } from "./planning.service";

@Module({
  imports: [BoardsModule],
  controllers: [PlanningController],
  providers: [PlanningService],
})
export class PlanningModule {}
