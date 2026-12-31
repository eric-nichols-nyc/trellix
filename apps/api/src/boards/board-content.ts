import { InternalServerErrorException } from "@nestjs/common";
import type { Prisma } from "../../generated/prisma/client";
import { randomShortLink } from "../common/short-link";

export async function allocateUniqueCardShortLinkTx(
  tx: Prisma.TransactionClient
): Promise<string> {
  for (let attempt = 0; attempt < 12; attempt++) {
    const candidate = randomShortLink();
    const taken = await tx.card.findUnique({
      where: { shortLink: candidate },
      select: { id: true },
    });
    if (!taken) {
      return candidate;
    }
  }
  throw new InternalServerErrorException(
    "Could not allocate a unique card shortLink; try again."
  );
}

export function escapeText(text: string) {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
