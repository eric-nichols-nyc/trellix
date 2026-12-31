import { isLocalRoadmapOrigin } from "./local-origin";

type Selection = FileSystemFileHandle & {
  queryPermission?: (options: { mode: "read" }) => Promise<PermissionState>;
};
type PickerWindow = Window & {
  showOpenFilePicker?: (options: {
    multiple: false;
    excludeAcceptAllOption: true;
    types: { accept: { "text/markdown": string[] } }[];
  }) => Promise<Selection[]>;
};

export type Failure = {
  status:
    | "unavailable"
    | "unsupported"
    | "cancelled"
    | "denied"
    | "missing"
    | "invalid-selection"
    | "too-large"
    | "unreadable";
};
type Snapshot = { status: "ready"; name: string; bytes: ArrayBuffer };
export type ReadResult = Snapshot | Failure;
type OpenResult =
  | (Snapshot & {
      handle?: FileSystemFileHandle;
      reread: () => Promise<ReadResult>;
    })
  | Failure;

export const maxRoadmapBytes = 1024 * 1024;
const markdownExtension = /\.(md|markdown)$/i;
function localBrowser(origin: string | undefined): PickerWindow | undefined {
  if (
    process.env.NODE_ENV === "development" &&
    typeof window !== "undefined" &&
    window.isSecureContext &&
    window.top === window &&
    isLocalRoadmapOrigin(origin) &&
    window.location.origin === origin
  ) {
    return window;
  }
}

function failure(error: unknown): Failure {
  if (error instanceof DOMException) {
    switch (error.name) {
      case "NotAllowedError":
      case "SecurityError":
        return { status: "denied" };
      case "NotFoundError":
        return { status: "missing" };
      default:
        break;
    }
  }
  return { status: "unreadable" };
}

export async function readMarkdownFile(file: File): Promise<ReadResult> {
  if (!markdownExtension.test(file.name)) {
    return { status: "invalid-selection" };
  }
  if (file.size > maxRoadmapBytes) {
    return { status: "too-large" };
  }
  try {
    return {
      status: "ready",
      name: file.name,
      bytes: await file.arrayBuffer(),
    };
  } catch (error) {
    return failure(error);
  }
}

export function readConnectedFile(
  origin: string,
  handle: FileSystemFileHandle
): Promise<ReadResult> {
  if (!localBrowser(origin)) {
    return Promise.resolve({ status: "unavailable" });
  }
  return read(handle);
}

async function read(selection: Selection): Promise<ReadResult> {
  try {
    if (
      selection.queryPermission &&
      (await selection.queryPermission({ mode: "read" })) !== "granted"
    ) {
      return { status: "denied" };
    }
    return await readMarkdownFile(await selection.getFile());
  } catch (error) {
    return failure(error);
  }
}

// Invoke from a user gesture. A new selection is a preview, never a confirmed
// replacement for a missing document, even when the names and bytes match.
export async function chooseLocalRoadmap(origin?: string): Promise<OpenResult> {
  const browser = localBrowser(origin);
  if (!browser) {
    return { status: "unavailable" };
  }
  if (typeof browser.showOpenFilePicker !== "function") {
    return { status: "unsupported" };
  }

  let selections: Selection[];
  try {
    selections = await browser.showOpenFilePicker({
      multiple: false,
      excludeAcceptAllOption: true,
      types: [{ accept: { "text/markdown": [".md", ".markdown"] } }],
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      return { status: "cancelled" };
    }
    return failure(error);
  }

  const [selection] = selections;
  if (
    selections.length !== 1 ||
    !selection ||
    !markdownExtension.test(selection.name)
  ) {
    return { status: "invalid-selection" };
  }
  const snapshot = await read(selection);
  if (snapshot.status !== "ready") {
    return snapshot;
  }

  // Only confirmed connections persist a handle. A preview keeps it in memory.
  let expired: Failure | undefined;
  async function reread(): Promise<ReadResult> {
    if (!localBrowser(origin)) {
      return { status: "unavailable" };
    }
    if (expired) {
      return expired;
    }
    const result = await read(selection);
    if (result.status === "missing" || result.status === "denied") {
      expired = result;
    }
    return expired ?? result;
  }
  return { ...snapshot, reread, handle: selection };
}
