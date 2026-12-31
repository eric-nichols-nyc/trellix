import { isLocalRoadmapOrigin } from "./local-origin";

type Selection = Pick<FileSystemFileHandle, "getFile" | "name"> & {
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
type OpenResult = (Snapshot & { reread: () => Promise<ReadResult> }) | Failure;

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

async function read(selection: Selection): Promise<ReadResult> {
  try {
    if (
      selection.queryPermission &&
      (await selection.queryPermission({ mode: "read" })) !== "granted"
    ) {
      return { status: "denied" };
    }
    const file = await selection.getFile();
    // Check each new snapshot before allocating the buffer.
    if (file.size > 1024 * 1024) {
      return { status: "too-large" };
    }
    return {
      status: "ready",
      name: file.name,
      bytes: await file.arrayBuffer(),
    };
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

  // Keep the handle private. After loss of access require a new picker gesture.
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
  return { ...snapshot, reread };
}
