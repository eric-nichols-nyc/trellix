import { Button } from "@repo/design-system/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
  DialogTrigger,
} from "@repo/design-system/components/ui/dialog";
import { useState } from "react";
import {
  connectRoadmap,
  importRoadmap,
  importWorkspaces,
} from "@/lib/api/boards/import-roadmap-client";
import type { Roadmap } from "@/lib/roadmaps/parse-roadmap";
import { confirmFile, type RoadmapSource } from "@/lib/roadmaps/roadmap-access";
import { boardPhases } from "@/lib/roadmaps/standalone-board";

type Props = {
  roadmap: Roadmap;
  disabled: boolean;
  requestId: string;
  source?: RoadmapSource;
  refresh: (bytes: ArrayBuffer) => void;
};

function saveError(error: unknown) {
  if (error instanceof DOMException) {
    return "Could not access local file storage. Check browser permissions.";
  }
  return error instanceof Error
    ? error.message
    : "Could not save the board. Try again.";
}

export function ImportBoardDialog({
  roadmap,
  disabled,
  requestId,
  source,
  refresh,
}: Props) {
  const [name, setName] = useState(roadmap.title);
  const [connect, setConnect] = useState(Boolean(source));
  const [sourceId] = useState(() => crypto.randomUUID());
  const [copyId] = useState(() => crypto.randomUUID());
  const [known, setKnown] = useState<{
    id: string;
    status: "existing" | "unremembered";
  }>();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [workspaces, setWorkspaces] = useState<
    Awaited<ReturnType<typeof importWorkspaces>>
  >([]);
  const [workspaceId, setWorkspaceId] = useState("");
  const [error, setError] = useState("");
  const connecting = source !== undefined && connect;
  const action = connecting ? "Connect board" : "Create editable board";
  const submitText = saving ? "Creating board…" : action;
  const cannotSubmit =
    saving || loading || !workspaceId || (connecting && !name.trim());

  async function load() {
    setLoading(true);
    setError("");
    setKnown(undefined);
    setWorkspaces([]);
    try {
      const rows = await importWorkspaces();
      setWorkspaces(rows);
      const initial = rows.length === 1 ? rows[0].id : "";
      setWorkspaceId((old) =>
        rows.some((row) => row.id === old) ? old : initial
      );
      if (rows.length === 0) {
        setError("Create a workspace before importing a board.");
      }
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Could not load workspaces."
      );
    } finally {
      setLoading(false);
    }
  }

  async function saveConnection(selected: RoadmapSource) {
    const ownerId = workspaces.find((row) => row.id === workspaceId)?.ownerId;
    if (!ownerId) {
      throw new Error("Check that the local API supports connected boards.");
    }
    const result = await confirmFile(
      { workspaceId, ownerId },
      selected,
      (revision) =>
        connectRoadmap(roadmap, {
          workspaceId,
          requestId,
          sourceId,
          revision,
          filename: selected.handle.name,
          name: name.trim(),
        })
    );
    if (result.status === "created") {
      window.location.assign(`/b/${result.id}`);
      return;
    }
    setSaving(false);
    if (result.status === "changed") {
      setOpen(false);
      refresh(result.bytes);
      return;
    }
    setKnown(result);
  }

  async function save() {
    if (!workspaceId || saving) {
      return;
    }
    setSaving(true);
    setError("");
    try {
      if (connecting && source) {
        await saveConnection(source);
        return;
      }
      const key = await importRoadmap(
        roadmap,
        workspaceId,
        source ? copyId : requestId
      );
      window.location.assign(`/b/${encodeURIComponent(key)}`);
    } catch (cause) {
      setSaving(false);
      setError(saveError(cause));
    }
  }

  return (
    <Dialog
      onOpenChange={(next) => {
        if (!saving) {
          setOpen(next);
          if (next) {
            load();
          }
        }
      }}
      open={open}
    >
      <DialogTrigger asChild>
        <Button
          className="bg-blue-300 text-slate-950 hover:bg-blue-200"
          disabled={disabled || loading}
          size="sm"
          type="button"
        >
          {source ? "Save board" : "Import board"}
        </Button>
      </DialogTrigger>
      <DialogContent
        className="dark max-h-[90dvh] overflow-y-auto bg-card text-card-foreground"
        showCloseButton={!saving}
      >
        {known ? (
          <KnownBoard known={known} />
        ) : (
          <>
            <SaveSummary
              connecting={connecting}
              reusable={source !== undefined}
              roadmap={roadmap}
            />
            {source !== undefined && (
              <BoardMode {...{ connect, setConnect, saving, name, setName }} />
            )}
            <Destination
              {...{ loading, saving, workspaces, workspaceId, error }}
              setWorkspaceId={(id) => {
                setWorkspaceId(id);
                setError("");
              }}
            />
            <DialogFooter>
              <DialogClose asChild>
                <Button disabled={saving} variant="outline">
                  Cancel
                </Button>
              </DialogClose>
              {error.length > 0 && !workspaces.length ? (
                <Button onClick={load}>Retry</Button>
              ) : (
                <Button disabled={cannotSubmit} onClick={save}>
                  {submitText}
                </Button>
              )}
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

function KnownBoard({
  known,
}: {
  known: { id: string; status: "existing" | "unremembered" };
}) {
  return (
    <>
      <DialogTitle>
        {known.status === "existing"
          ? "Roadmap already connected"
          : "Board saved"}
      </DialogTitle>
      <DialogDescription>
        {known.status === "existing"
          ? "This file is already connected in this workspace."
          : "The browser could not remember this file. Open the saved board to restore access."}
      </DialogDescription>
      <DialogFooter>
        <DialogClose asChild>
          <Button variant="outline">Cancel</Button>
        </DialogClose>
        <Button asChild>
          <a href={`/b/${known.id}`}>Open board</a>
        </Button>
      </DialogFooter>
    </>
  );
}

function BoardMode({
  connect,
  setConnect,
  saving,
  name,
  setName,
}: {
  connect: boolean;
  setConnect: (v: boolean) => void;
  saving: boolean;
  name: string;
  setName: (v: string) => void;
}) {
  return (
    <fieldset className="grid gap-2 text-sm" disabled={saving}>
      <legend className="sr-only">Board type</legend>
      <label className="flex items-center gap-2">
        <input
          checked={connect}
          name="mode"
          onChange={() => setConnect(true)}
          type="radio"
        />
        Create connected board
      </label>
      <label className="flex items-center gap-2">
        <input
          checked={!connect}
          name="mode"
          onChange={() => setConnect(false)}
          type="radio"
        />
        Create editable copy
      </label>
      {connect ? (
        <label className="grid gap-2 font-medium">
          Board name
          <input
            className="rounded-md border bg-background px-3 py-2"
            maxLength={512}
            onChange={(e) => setName(e.target.value)}
            value={name}
          />
        </label>
      ) : null}
    </fieldset>
  );
}

function SaveSummary({
  roadmap,
  connecting,
  reusable,
}: {
  roadmap: Roadmap;
  connecting: boolean;
  reusable: boolean;
}) {
  const lists = boardPhases(roadmap);
  const cards = lists.flatMap((list) => list.cards);

  return (
    <>
      <DialogTitle>
        {reusable ? "Save roadmap" : "Import an editable copy"}
      </DialogTitle>
      <DialogDescription>
        Trellix saves the lists, cards, descriptions and checklists to your
        workspace’s database. The Markdown file stays on this device.
        {connecting
          ? " Trellix remembers read access in this browser. Edit lists, cards and tasks in the file. Click Sync Roadmap to see your changes. Use test data only."
          : " This copy won’t sync."}
      </DialogDescription>
      <div className="rounded-lg bg-muted p-3">
        <p className="wrap-anywhere font-semibold">{roadmap.title}</p>
        <p className="mt-1 text-muted-foreground text-sm">
          {lists.length} lists · {cards.length} cards
        </p>
      </div>
    </>
  );
}

function Destination({
  loading,
  saving,
  workspaces,
  workspaceId,
  error,
  setWorkspaceId,
}: {
  loading: boolean;
  saving: boolean;
  workspaces: Awaited<ReturnType<typeof importWorkspaces>>;
  workspaceId: string;
  error: string;
  setWorkspaceId: (id: string) => void;
}) {
  return (
    <>
      {loading ? <output>Loading workspaces…</output> : null}
      {workspaces.length > 0 && (
        <label className="grid gap-2 font-medium text-sm">
          Workspace
          <select
            className="w-full rounded-md border bg-background px-3 py-2"
            disabled={saving}
            onChange={(event) => {
              setWorkspaceId(event.target.value);
            }}
            value={workspaceId}
          >
            <option disabled value="">
              Select a workspace
            </option>
            {workspaces.map((workspace) => (
              <option key={workspace.id} value={workspace.id}>
                {workspace.name}
              </option>
            ))}
          </select>
        </label>
      )}
      {error.length > 0 && (
        <p className="wrap-anywhere text-red-300 text-sm" role="alert">
          {error}
        </p>
      )}
    </>
  );
}
