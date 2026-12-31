"use client";

import { cn } from "@repo/design-system/lib/utils";
import Image from "next/image";
import { useState } from "react";
import { UnsplashCredit } from "./unsplash-credit";

export function UnsplashCardCover({
  image,
  className,
}: {
  image: string;
  className?: string;
}) {
  const [failed, setFailed] = useState<string>();
  if (failed === image) {
    return null;
  }

  return (
    <div
      className={cn(
        "relative w-full shrink-0 overflow-hidden bg-zinc-800",
        className
      )}
    >
      <Image
        alt=""
        className="object-cover"
        fill
        onError={() => setFailed(image)}
        src={image}
        unoptimized
      />
      <UnsplashCredit
        className="absolute right-1 bottom-1 max-w-[calc(100%-0.5rem)] px-1.5 text-[10px] leading-4"
        image={image}
      />
    </div>
  );
}
