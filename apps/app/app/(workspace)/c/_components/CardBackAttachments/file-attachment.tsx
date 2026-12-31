"use client";

import { FileText, Globe } from "lucide-react";
import Image from "next/image";

import { formatCardDateTime } from "@/lib/datetime/format-card-date-time";
import type { BoardAttachment } from "@/types/board-detail";
import { CardBackAttachmentActions } from "./card-back-attachment-actions";
import { OpenAttachmentExternalLinkButton } from "./open-attachment-external-link-button";

function isImageAttachment(attachment: BoardAttachment): boolean {
  return attachment.mimeType?.startsWith("image/") === true;
}

export type FileAttachmentProps = {
  attachment: BoardAttachment;
};

export function FileAttachment({ attachment }: FileAttachmentProps) {
  if (
    !(
      URL.canParse(attachment.url) &&
      ["https:", "http:"].includes(new URL(attachment.url).protocol)
    )
  ) {
    return (
      <p className="text-sm text-zinc-400">
        {attachment.name} · Link unavailable
      </p>
    );
  }
  const Icon = attachment.isUpload ? FileText : Globe;
  return (
    <div className="group flex items-center gap-3 rounded-md border border-zinc-800 bg-zinc-900/70 p-2">
      <div className="flex h-12 w-16 shrink-0 items-center justify-center overflow-hidden rounded bg-zinc-800">
        {isImageAttachment(attachment) ? (
          <Image
            alt=""
            className="h-full w-full object-cover"
            height={48}
            loading="lazy"
            src={attachment.url}
            unoptimized
            width={64}
          />
        ) : (
          <Icon className="size-4 text-zinc-400" />
        )}
      </div>

      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold text-sm text-zinc-200">
          {attachment.name}
        </p>
        <p className="text-[12px] text-zinc-500">
          Added {formatCardDateTime(attachment.createdAt) ?? "recently"}
        </p>
      </div>

      <div className="flex items-center gap-1">
        <OpenAttachmentExternalLinkButton
          fileName={attachment.name}
          href={attachment.url}
        />

        <CardBackAttachmentActions attachment={attachment} />
      </div>
    </div>
  );
}
