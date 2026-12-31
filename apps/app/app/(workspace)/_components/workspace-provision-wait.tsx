"use client";

import { Button } from "@repo/design-system/components/ui/button";
import { useRouter } from "next/navigation";
import { useCallback, useState, useTransition } from "react";
import { signOut } from "@/lib/auth/client";

/**
 * Props from `(workspace)/layout.tsx` after `getMyWorkspaces()` / Nest indicates the user
 * should not enter the main workspace shell yet.
 */
type WorkspaceProvisionWaitProps = {
  /**
   * - **`provisioning`**: Nest 404 (no `User` yet) or empty workspace list — setup delay.
   * - **`error`**: fetch failure, 5xx, missing `API_URL`, etc.
   */
  variant: "provisioning" | "error" | "conflict";
  /** Optional technical hint for `error` only; keep short — no raw API response bodies. */
  detail?: string;
};

/**
 * Full-screen blocking UI when workspace data is not available.
 * **Retry** re-runs the parent server layout (`router.refresh()` → `loadWorkspaceGateState` again).
 * **Sign out** ends the session and returns to `/sign-in` if the user is stuck.
 */
export function WorkspaceProvisionWait({
  variant,
  detail,
}: WorkspaceProvisionWaitProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [signingOut, setSigningOut] = useState(false);

  const handleRetry = useCallback(() => {
    startTransition(() => {
      router.refresh();
    });
  }, [router]);

  const handleSignOut = useCallback(async () => {
    setSigningOut(true);
    if (!(await signOut())) {
      setSigningOut(false);
    }
  }, []);

  const handleReloadPage = useCallback(() => {
    window.location.reload();
  }, []);

  const isProvisioning = variant === "provisioning";

  if (variant === "conflict") {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 p-6">
        <h1 className="font-semibold text-2xl">Workspace unavailable</h1>
        <p className="text-muted-foreground text-sm">
          This email belongs to an existing workspace. Sign in with the account
          that owns it or contact the administrator to restore access.
        </p>
        <Button disabled={signingOut} onClick={handleSignOut} variant="outline">
          Sign out
        </Button>
      </main>
    );
  }

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-6 bg-background px-6 text-center">
      {/* Copy + optional error detail */}
      <div className="max-w-md space-y-2">
        <h1 className="text-foreground text-xl font-semibold tracking-tight">
          {isProvisioning
            ? "Setting up your account"
            : "Couldn’t load your workspace"}
        </h1>
        <p className="text-muted-foreground text-sm leading-relaxed">
          {isProvisioning
            ? "Your workspace is still being created. This usually takes a few seconds after sign-in. You can retry, or sign out and try again."
            : "We couldn’t reach the server or complete setup. Check your connection and try again."}
        </p>
        {!isProvisioning && detail ? (
          <p className="text-muted-foreground font-mono text-xs break-all opacity-80">
            {detail}
          </p>
        ) : null}
      </div>
      {/* Re-fetch server layout vs leave the broken session */}
      <div className="flex flex-wrap items-center justify-center gap-3">
        <Button disabled={pending} onClick={handleRetry} type="button">
          {pending ? "Retrying…" : "Retry"}
        </Button>
        <Button onClick={handleReloadPage} type="button" variant="outline">
          Reload page
        </Button>
        <Button
          disabled={signingOut}
          onClick={() => handleSignOut()}
          type="button"
          variant="outline"
        >
          {signingOut ? "Signing out…" : "Sign out"}
        </Button>
      </div>
    </div>
  );
}
