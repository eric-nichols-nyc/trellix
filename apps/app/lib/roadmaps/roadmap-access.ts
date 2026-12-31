import type { ReadResult } from "./local-roadmap";

export type RoadmapSource = {
  handle: FileSystemFileHandle;
  bytes: ArrayBuffer;
  reread: () => Promise<ReadResult>;
};

type Scope = { ownerId: string; workspaceId: string };
type Remembered = Scope & { boardId: string; handle: FileSystemFileHandle };

export async function revision(bytes: ArrayBuffer) {
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0")
  ).join("");
}

function openAccess() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("trellix-roadmaps", 1);
    request.onupgradeneeded = () => {
      const files = request.result.createObjectStore("files", {
        keyPath: ["ownerId", "workspaceId", "boardId"],
      });
      files.createIndex("workspace", ["ownerId", "workspaceId"]);
    };
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
  });
}

async function entries({ ownerId, workspaceId }: Scope) {
  const db = await openAccess();
  try {
    return await new Promise<Remembered[]>((resolve, reject) => {
      const request = db
        .transaction("files")
        .objectStore("files")
        .index("workspace")
        .getAll([ownerId, workspaceId]);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  } finally {
    db.close();
  }
}

export async function rememberedHandle(scope: Scope & { boardId: string }) {
  const files = await entries(scope);
  return files.find((file) => file.boardId === scope.boardId)?.handle;
}

async function remember(entry: Remembered) {
  const db = await openAccess();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction("files", "readwrite");
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error);
      tx.objectStore("files").put(entry);
    });
  } finally {
    db.close();
  }
}

function connectionLock<T>(scope: Scope, action: () => Promise<T>) {
  return navigator.locks.request(
    `trellix-roadmap:${scope.ownerId}:${scope.workspaceId}`,
    action
  );
}

export function restoreAccess(entry: Remembered) {
  return connectionLock(entry, async () => {
    for (const old of await entries(entry)) {
      const same = await old.handle.isSameEntry(entry.handle);
      if (old.boardId === entry.boardId && !same) {
        throw new Error("Select the original roadmap for this board.");
      }
      if (old.boardId !== entry.boardId && same) {
        throw new Error("This file belongs to another board.");
      }
    }
    await remember(entry);
  });
}

// Serialize the lookup and commit across tabs. Never store an unconfirmed handle.
export function confirmFile(
  scope: Scope,
  source: RoadmapSource,
  save: (digest: string) => Promise<{ id: string; existing: boolean }>
) {
  return connectionLock(scope, async () => {
    for (const old of await entries(scope)) {
      if (await old.handle.isSameEntry(source.handle)) {
        return { status: "existing", id: old.boardId } as const;
      }
    }
    const current = await source.reread();
    if (current.status !== "ready") {
      throw new Error(
        "Could not reread this file. Choose it again to restore access."
      );
    }
    const digest = await revision(current.bytes);
    if (digest !== (await revision(source.bytes))) {
      return { status: "changed", bytes: current.bytes } as const;
    }
    const board = await save(digest);
    if (board.existing) {
      return { status: "existing", id: board.id } as const;
    }
    try {
      await remember({ ...scope, boardId: board.id, handle: source.handle });
    } catch {
      return { status: "unremembered", id: board.id } as const;
    }
    return { status: "created", id: board.id } as const;
  });
}
