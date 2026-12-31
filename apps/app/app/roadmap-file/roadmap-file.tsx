"use client";

import { Button } from "@repo/design-system/components/ui/button";
import { FileText } from "lucide-react";
import { useRef, useState } from "react";
import {
  chooseLocalRoadmap,
  type Failure,
  type ReadResult,
} from "@/lib/roadmaps/local-roadmap";
import { type Preview, parseRoadmap } from "@/lib/roadmaps/parse-roadmap";
import { RoadmapPreview } from "./roadmap-preview";

const messages: Record<Failure["status"], string> = {
  unavailable: "Open this page at the configured local Trellix address.",
  unsupported:
    "This browser cannot open a local roadmap. Try Chrome on desktop.",
  cancelled: "Selection cancelled.",
  denied: "Read access ended. Choose the file again to allow access.",
  missing: "The file could not be found. Choose it again at its new location.",
  "invalid-selection": "Choose one .md or .markdown file.",
  "too-large": "Choose a file no larger than 1 MiB.",
  unreadable:
    "The file could not be read. Check that it is available and choose it again.",
};

export function RoadmapFile({ origin }: { readonly origin: string }) {
  const reread = useRef<(() => Promise<ReadResult>) | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("No file selected.");
  const [name, setName] = useState("");

  const [preview, setPreview] = useState<Preview>();

  function clear() {
    setPreview(undefined);
    reread.current = null;
    setName("");
    setMessage("No file selected.");
  }

  async function open(): Promise<ReadResult> {
    const result = await chooseLocalRoadmap(origin);
    if (result.status === "ready") {
      reread.current = result.reread;
    }
    return result;
  }

  async function check() {
    setBusy(true);
    try {
      const result = await (reread.current ?? open)();
      if (result.status !== "ready") {
        clear();
        setMessage(messages[result.status]);
        return;
      }
      setName(result.name);
      setPreview(parseRoadmap(result.bytes));
      setMessage(
        `Read successfully · ${result.bytes.byteLength.toLocaleString()} bytes`
      );
    } finally {
      setBusy(false);
    }
  }

  const status = busy ? "Reading roadmap…" : message;

  return (
    <main className="h-dvh overflow-auto bg-muted/30 px-4 py-6 sm:py-10">
      <div className="mx-auto max-w-3xl space-y-7">
        <section
          aria-labelledby="file-heading"
          className="space-y-4 rounded-xl border bg-card p-6 text-card-foreground shadow-sm"
        >
          <div className="flex items-center gap-2 text-muted-foreground text-sm">
            <FileText aria-hidden size={18} />
            Local file · Read only
          </div>
          <h1 className="font-semibold text-2xl" id="file-heading">
            Preview a Markdown roadmap
          </h1>
          <p className="text-muted-foreground text-sm leading-relaxed">
            Choose one .md or .markdown file up to 1 MiB. Preview it in this tab
            without uploading the file or creating a board.
          </p>
          <output className="block space-y-1 rounded-lg bg-muted p-4 text-sm">
            {name.length > 0 && (
              <span className="block break-all font-medium">{name}</span>
            )}
            <span className="block">{status}</span>
          </output>
          <div className="flex flex-wrap gap-2">
            <Button disabled={busy} onClick={check} type="button">
              {name ? "Refresh preview" : "Choose Markdown file"}
            </Button>
            {name.length > 0 && (
              <Button
                disabled={busy}
                onClick={clear}
                type="button"
                variant="outline"
              >
                Clear selection
              </Button>
            )}
          </div>
        </section>
        {preview !== undefined && "error" in preview ? (
          <p
            className="rounded-lg border border-destructive p-4 text-sm"
            role="alert"
          >
            {preview.error}
          </p>
        ) : null}
        {preview !== undefined && "roadmap" in preview ? (
          <RoadmapPreview roadmap={preview.roadmap} />
        ) : null}
      </div>
    </main>
  );
}
