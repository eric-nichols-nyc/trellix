"use client";

import { cn } from "@repo/design-system/lib/utils";
import type { CSSProperties } from "react";
import { UnsplashCardCover } from "@/app/(workspace)/_components/unsplash-card-cover";
import { isUnsplashPhoto } from "@/app/(workspace)/_components/unsplash-credit";

export type CardFrontCoverProps = {
  coverColor?: string | null;
  coverImage?: string | null;
  className?: string;
};

/**
 * List-card cover strip: image as `background-size: cover` (132px tall), else solid `coverColor` (64px).
 * Image covers get a dark top gradient so the card overflow trigger stays visible.
 * Returns `null` when neither is set.
 */
export function CardFrontCover({
  coverColor,
  coverImage,
  className,
}: CardFrontCoverProps) {
  if (isUnsplashPhoto(coverImage)) {
    return (
      <UnsplashCardCover
        className={cn(
          "h-[132px] rounded-t-lg after:pointer-events-none after:absolute after:inset-x-0 after:top-0 after:h-16 after:bg-linear-to-b after:from-black/60 after:to-transparent",
          className
        )}
        image={coverImage}
      />
    );
  }
  const hasImage = Boolean(coverImage?.trim());
  const hasColor = Boolean(coverColor?.trim());

  if (!(hasImage || hasColor)) {
    return null;
  }

  const style: CSSProperties =
    hasImage === true
      ? {
          backgroundImage: `url(${coverImage})`,
          backgroundPosition: "center",
          backgroundRepeat: "no-repeat",
          backgroundSize: "cover",
        }
      : { backgroundColor: String(coverColor) };

  return (
    <div
      aria-hidden
      className={cn(
        "relative w-full shrink-0 overflow-hidden rounded-t-[8px] bg-zinc-600",
        hasImage ? "h-[132px]" : "h-16",
        className
      )}
    >
      <div className="absolute inset-0" style={style} />
      {hasImage ? (
        <div
          className={cn(
            "pointer-events-none absolute inset-x-0 top-0 z-1 h-16",
            "bg-linear-to-b from-black/60 via-black/25 to-transparent"
          )}
        />
      ) : null}
    </div>
  );
}
