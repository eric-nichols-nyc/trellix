"use client";

import { useQuery } from "@tanstack/react-query";
import { usePathname, useRouter } from "next/navigation";
import { PlanningDialog } from "@/app/(workspace)/_components/planning/planning-dialog";
import { BoardList } from "@/app/(workspace)/b/_components/BoardList/board-list";
import { CardBackCover } from "@/app/(workspace)/c/_components/CardBackCover/card-back-cover";
import { fetchBoardDetailClient } from "@/lib/api/boards/fetch-board-detail-client";
import { boardDetailQueryKey } from "@/queries/board-detail-query";

// Isolated Next entry point for Playwright. All requests are fulfilled by the test.
export default function CoverFixture() {
  const path = usePathname();
  const router = useRouter();
  const boardKey = "paris";
  const { data } = useQuery({
    queryKey: boardDetailQueryKey(boardKey),
    queryFn: () => fetchBoardDetailClient(boardKey, "fixture"),
    enabled: path !== "/",
  });
  if (path === "/") {
    return (
      <PlanningDialog
        close={() => null}
        direct
        restoreFocus={() => null}
        search={false}
        workspaceId="00000000-0000-4000-8000-000000000001"
        workspaceName="Trips"
      />
    );
  }
  if (!data) {
    return null;
  }
  const list = data.lists[0];
  const card = list.cards.find((item) => path === `/c/${item.shortLink}`);
  if (card) {
    return (
      <CardBackCover
        backHref="/b/paris"
        boardLists={data.lists}
        boardName={data.name}
        coverColor={card.coverColor}
        coverImage={card.coverImage}
        currentListId={list.id}
        listName={list.name}
        mode="modal"
        onRequestClose={() => router.back()}
      />
    );
  }
  return (
    <main className="flex h-dvh flex-col">
      <BoardList board={data} boardKey={boardKey} />
    </main>
  );
}
