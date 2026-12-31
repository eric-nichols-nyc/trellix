"use client";

import { Button } from "@repo/design-system/components/ui/button";
import { Textarea } from "@repo/design-system/components/ui/textarea";
import { ClipboardPaste, Columns3, FileUp, RefreshCw, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import {
  chooseLocalRoadmap,
  type Failure,
  maxRoadmapBytes,
  type ReadResult,
  readMarkdownFile,
} from "@/lib/roadmaps/local-roadmap";
import { parseRoadmap, type Roadmap } from "@/lib/roadmaps/parse-roadmap";
import type { RoadmapSource } from "@/lib/roadmaps/roadmap-access";
import { ImportBoardDialog } from "./import-board-dialog";
import { RoadmapPreview } from "./roadmap-preview";

const messages: Record<Failure["status"], string> = {
  unavailable: "Open this page at the configured local Trellix address.",
  unsupported:
    "This browser does not support refresh. Choose a file or paste Markdown instead.",
  cancelled: "Selection cancelled.",
  denied: "Read access ended. Choose the file again to allow access.",
  missing: "The file could not be found. Choose it again at its new location.",
  "invalid-selection": "Choose one .md or .markdown file.",
  "too-large": "Use Markdown no larger than 1 MiB.",
  unreadable:
    "The file could not be read. Check that it is available and choose it again.",
};

type Reread = () => Promise<ReadResult>;
type Selection = {
  name: string;
  bytes: ArrayBuffer;
  reread?: Reread;
  handle?: FileSystemFileHandle;
};
type Snapshot = {
  requestId: string;
  roadmap: Roadmap;
  name: string;
  reread?: Reread;
  source?: RoadmapSource;
  previewId: string;
};

function readSelection(
  origin: string,
  file?: File,
  reread?: Reread
): Promise<ReadResult & Partial<Selection>> {
  if (file) {
    return readMarkdownFile(file);
  }
  return reread ? reread() : chooseLocalRoadmap(origin);
}

export function RoadmapFile({
  origin,
  trial,
}: {
  readonly origin: string;
  readonly trial: boolean;
}) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [canRefresh, setCanRefresh] = useState(false);
  const [snapshot, setSnapshot] = useState<Snapshot>();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [refreshed, setRefreshed] = useState(false);
  const [pasting, setPasting] = useState(false);
  const editing = !snapshot || pasting;
  const offerRefresh = snapshot ? Boolean(snapshot.reread) : canRefresh;
  useEffect(() => {
    setCanRefresh(
      "showOpenFilePicker" in window &&
        typeof window.showOpenFilePicker === "function"
    );
  }, []);

  function clear() {
    setRefreshed(false);
    setSnapshot(undefined);
    setPasting(false);
    setMessage("");
  }

  function preview(
    { name, bytes, reread, handle }: Selection,
    previewId: string = crypto.randomUUID()
  ) {
    setRefreshed(false);
    if (bytes.byteLength > maxRoadmapBytes) {
      setMessage(messages["too-large"]);
      return;
    }
    const result = parseRoadmap(bytes, { strict: true });
    if ("error" in result) {
      setMessage(result.error);
      return;
    }
    setSnapshot({
      requestId: crypto.randomUUID(),
      previewId,
      source: trial && handle && reread ? { handle, bytes, reread } : undefined,
      name,
      roadmap: result.roadmap,
      reread,
    });
    setMessage("");
    setPasting(false);
    setRefreshed(previewId === snapshot?.previewId);
  }

  async function read(file?: File) {
    setBusy(true);
    try {
      const reread = file ? undefined : snapshot?.reread;
      const result = await readSelection(origin, file, reread);
      if (result.status !== "ready") {
        if (
          snapshot &&
          reread &&
          ["missing", "denied"].includes(result.status)
        ) {
          setSnapshot({ ...snapshot, reread: undefined, source: undefined });
        }
        setMessage(messages[result.status]);
        return;
      }
      if (reread) {
        preview({ ...result, reread, handle: snapshot?.source?.handle });
      } else {
        preview(result);
      }
    } finally {
      setBusy(false);
    }
  }

  const reusable = trial && canRefresh;
  const openLabel = reusable ? "Choose roadmap" : "Open with refresh";
  const pickerLabel = snapshot?.reread ? "Refresh preview" : openLabel;
  return (
    <main className="dark flex h-dvh flex-col bg-[#17181c] text-zinc-100">
      <div className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-2 border-white/10 border-b px-4 py-2.5 text-sm">
        <div className="flex items-center gap-2 font-bold text-lg">
          <Columns3
            aria-hidden
            className="size-5 text-[var(--app-blue-accent)]"
          />
          Trellix
        </div>
        <span className="border-white/20 border-l pl-3 text-zinc-300 text-xs">
          Read-only preview
        </span>
        <span className="min-w-0 flex-1 truncate text-right text-xs text-zinc-400">
          {snapshot?.name}
        </span>
        <input
          accept=".md,.markdown"
          aria-label="Markdown file"
          hidden
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file) {
              read(file);
            }
          }}
          ref={fileInput}
          type="file"
        />
        <div className="flex flex-wrap items-center gap-1.5 max-sm:w-full">
          <Button
            aria-label={reusable ? "Choose once" : "Choose Markdown file"}
            disabled={busy}
            onClick={() => fileInput.current?.click()}
            size="sm"
            type="button"
            variant="secondary"
          >
            <FileUp aria-hidden />
            {reusable ? "Choose once" : "Choose file"}
          </Button>
          {!editing && (
            <Button
              disabled={busy}
              onClick={() => {
                setMessage("");
                setPasting(true);
              }}
              size="sm"
              type="button"
              variant="secondary"
            >
              <ClipboardPaste aria-hidden />
              Paste Markdown
            </Button>
          )}
          {offerRefresh ? (
            <Button
              disabled={busy}
              onClick={() => read()}
              size="sm"
              type="button"
              variant="ghost"
            >
              <RefreshCw aria-hidden />
              {pickerLabel}
            </Button>
          ) : null}
          {snapshot !== undefined && !pasting && (
            <ImportBoardDialog
              disabled={busy || message.length > 0}
              key={snapshot.previewId}
              refresh={(bytes) =>
                preview(
                  {
                    bytes,
                    name: snapshot.name,
                    reread: snapshot.reread,
                    handle: snapshot.source?.handle,
                  },
                  snapshot.previewId
                )
              }
              requestId={snapshot.requestId}
              roadmap={snapshot.roadmap}
              source={snapshot.source}
            />
          )}
          {snapshot !== undefined && (
            <Button
              aria-label="Clear selection"
              disabled={busy}
              onClick={clear}
              size="icon-sm"
              title="Clear selection"
              type="button"
              variant="ghost"
            >
              <X aria-hidden />
            </Button>
          )}
        </div>
      </div>
      <ReadMessage {...{ refreshed, busy, message }} hasPreview={!!snapshot} />
      {editing ? (
        <PasteEditor
          busy={busy}
          cancel={() => {
            setPasting(false);
            setMessage("");
          }}
          key={String(pasting)}
          replacing={pasting}
          reusable={reusable}
          submit={(value) => {
            if (value.length > maxRoadmapBytes) {
              setMessage(messages["too-large"]);
              return;
            }
            preview({
              name: "Pasted Markdown",
              bytes: new TextEncoder().encode(value).buffer,
            });
          }}
        />
      ) : null}
      {snapshot !== undefined && <RoadmapPreview roadmap={snapshot.roadmap} />}
    </main>
  );
}

function PasteEditor({
  reusable,
  busy,
  replacing,
  cancel,
  submit,
}: {
  reusable: boolean;
  busy: boolean;
  replacing: boolean;
  cancel: () => void;
  submit: (value: string) => void;
}) {
  const pasteInput = useRef<HTMLTextAreaElement>(null);

  const sectionStyle = replacing ? { maxHeight: "48%" } : undefined;
  const inputStyle = replacing ? { height: "15dvh" } : undefined;
  useEffect(() => {
    if (replacing) {
      pasteInput.current?.focus();
    }
  }, [replacing]);
  return (
    <section className="min-h-0 overflow-y-auto px-4 py-6" style={sectionStyle}>
      <div className="mx-auto max-w-2xl space-y-4">
        <h1 className="font-semibold text-2xl">Preview a Markdown roadmap</h1>
        <p className="text-sm text-zinc-300">
          {reusable
            ? "Choose a roadmap to connect it or save an editable copy. Pasting or choosing a file once creates an editable copy only."
            : "Paste Markdown or choose a file to preview it locally. You can then save an editable copy."}{" "}
          Supports .md and .markdown files up to 1 MiB.
        </p>
        <Textarea
          aria-label="Paste Markdown"
          className="field-sizing-fixed h-[35dvh] min-h-32 bg-black/20 font-mono text-sm"
          placeholder={
            "# Project roadmap\n\n## Phase 1 — Foundation\n### 1.1 — Setup\n- [ ] Verify the development environment"
          }
          ref={pasteInput}
          spellCheck={false}
          style={inputStyle}
        />
        <div className="flex gap-2">
          <Button
            disabled={busy}
            onClick={() => submit(pasteInput.current?.value ?? "")}
            type="button"
          >
            Preview board
          </Button>
          {replacing ? (
            <Button
              disabled={busy}
              onClick={cancel}
              type="button"
              variant="outline"
            >
              Cancel
            </Button>
          ) : null}
        </div>
      </div>
    </section>
  );
}

function ReadMessage({
  refreshed,
  busy,
  message,
  hasPreview,
}: {
  refreshed: boolean;
  busy: boolean;
  message: string;
  hasPreview: boolean;
}) {
  return (
    <div aria-live="polite" className="shrink-0">
      {refreshed === true && message.length === 0 ? (
        <p className="px-4 py-2 text-sm">
          The file changed. Review the refreshed preview and confirm again.
        </p>
      ) : null}
      {busy ? <p className="px-4 py-2 text-sm">Reading roadmap…</p> : null}
      {message.length > 0 && (
        <p
          className="max-h-24 overflow-y-auto wrap-anywhere bg-amber-950 px-4 py-2 text-amber-100 text-sm"
          role="alert"
        >
          {message} {hasPreview ? "The previous preview is unchanged." : null}
        </p>
      )}
    </div>
  );
}
