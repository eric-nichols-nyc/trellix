"use client";

import { Button } from "@repo/design-system/components/ui/button";
import { Input } from "@repo/design-system/components/ui/input";
import { Label } from "@repo/design-system/components/ui/label";
import { LayoutGrid, LoaderCircle } from "lucide-react";
import Link from "next/link";
import { type FormEvent, useState } from "react";
import { authClient } from "@/lib/auth/client";

type Mode = "login" | "register" | "verify" | "forgot" | "reset";
const copy = {
  login: ["Welcome back", "Sign in to your Trellix workspace.", "Sign in"],
  register: [
    "Create your account",
    "Start organizing your work with Trellix.",
    "Create account",
  ],
  verify: [
    "Check your email",
    "Enter the verification code sent to",
    "Verify email",
  ],
  forgot: [
    "Forgot your password?",
    "Enter your email to request a reset code.",
    "Send reset code",
  ],
  reset: [
    "Choose a new password",
    "If you have an account, we sent a code to",
    "Reset password",
  ],
};

export function AuthForm({ initial }: { initial: "login" | "register" }) {
  const [mode, setMode] = useState<Mode>(initial);
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [title, hint, action] = copy[mode];
  const code = mode === "verify" || mode === "reset";
  const entry = mode === "login" || mode === "register";
  const change = (next: Mode) => {
    setError("");
    setNotice("");
    setMode(next);
  };

  async function run(task: () => Promise<void>) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await task();
    } catch {
      setError("Couldn’t connect. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  async function sendCode(type: "verify" | "reset") {
    const result =
      type === "verify"
        ? await authClient.emailOtp.sendVerificationOtp({
            email,
            type: "email-verification",
          })
        : await authClient.emailOtp.requestPasswordReset({ email });
    if (result.error) {
      setError(
        result.error.message || "Couldn’t send the code. Please try again."
      );
      return;
    }
    change(type);
    if (mode === type) {
      setNotice("A new code has been requested.");
    }
  }

  async function enterAccount(name: string, password: string) {
    const result =
      mode === "login"
        ? await authClient.signIn.email({ email, password })
        : await authClient.signUp.email({ email, password, name });
    if (result.error) {
      if (result.error.code === "EMAIL_NOT_VERIFIED") {
        return sendCode("verify");
      }
      return setError(
        mode === "login"
          ? "Check your email and password and try again."
          : result.error.message || "Couldn’t create your account."
      );
    }
    if (!result.data?.user.emailVerified) {
      return sendCode("verify");
    }
    window.location.replace("/w");
  }

  async function finishChallenge(otp: string, password: string) {
    const { error: failure } =
      mode === "reset"
        ? await authClient.emailOtp.resetPassword({ email, otp, password })
        : await authClient.emailOtp.verifyEmail({ email, otp });
    if (failure) {
      setError(failure.message || "Check the code and try again.");
      return;
    }
    if (mode === "reset") {
      change("login");
      setNotice("Password updated. Sign in with your new password.");
      return;
    }
    window.location.replace("/w");
  }

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fields = new FormData(e.currentTarget);
    const password = String(fields.get("password") ?? "");
    const otp = String(fields.get("otp") ?? "").trim();
    await run(async () => {
      if (mode === "forgot") {
        return sendCode("reset");
      }
      if (code) {
        return finishChallenge(otp, password);
      }
      await enterAccount(String(fields.get("name") ?? "").trim(), password);
    });
  }

  return (
    <main className="grid min-h-dvh place-items-center bg-muted/40 px-4 py-10">
      <section
        aria-labelledby="auth-title"
        className="w-full max-w-[410px] rounded-2xl border bg-background p-6 shadow-sm sm:p-8"
      >
        <Link
          className="mb-8 inline-flex items-center gap-2 font-semibold text-lg"
          href="/"
        >
          <span className="rounded-lg bg-primary p-1.5 text-primary-foreground">
            <LayoutGrid aria-hidden size={19} />
          </span>
          Trellix
        </Link>
        <h1 className="font-semibold text-2xl tracking-tight" id="auth-title">
          {title}
        </h1>
        <p className="mt-1 break-words text-muted-foreground text-sm">
          {hint}
          {code ? ` ${email}.` : ""}
        </p>
        {entry ? (
          <>
            <Button
              className="mt-6 w-full"
              disabled={busy}
              onClick={() =>
                run(async () => {
                  const { error: failure } = await authClient.signIn.social({
                    provider: "google",
                    callbackURL: new URL("/w", window.location.origin).href,
                  });
                  if (failure) {
                    setError("Google sign-in failed. Please try again.");
                  }
                })
              }
              type="button"
              variant="outline"
            >
              Continue with Google
            </Button>
            <div className="my-5 flex items-center gap-3 text-muted-foreground text-xs">
              <hr className="flex-1" />
              or use email
              <hr className="flex-1" />
            </div>
          </>
        ) : null}
        <form
          className={entry ? "space-y-4" : "mt-6 space-y-4"}
          key={mode}
          onSubmit={submit}
        >
          {mode === "register" ? (
            <div className="space-y-2">
              <Label htmlFor="name">Full name</Label>
              <Input
                autoComplete="name"
                id="name"
                maxLength={100}
                name="name"
                pattern=".*\S.*"
                required
              />
            </div>
          ) : null}
          {code ? (
            <div className="space-y-2">
              <Label htmlFor="otp">Verification code</Label>
              <Input
                autoComplete="one-time-code"
                id="otp"
                inputMode="numeric"
                name="otp"
                required
              />
            </div>
          ) : (
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                autoComplete="email"
                disabled={busy}
                id="email"
                name="email"
                onChange={(e) => setEmail(e.target.value)}
                required
                type="email"
                value={email}
              />
            </div>
          )}
          <PasswordField busy={busy} change={change} mode={mode} />
          {error ? (
            <p className="text-destructive text-sm" role="alert">
              {error}
            </p>
          ) : null}
          {notice ? <output className="text-sm">{notice}</output> : null}
          <Button className="w-full" disabled={busy} type="submit">
            {busy ? (
              <LoaderCircle aria-hidden className="animate-spin" />
            ) : null}
            {action}
          </Button>
        </form>
        <AuthNavigation
          back={() => change("login")}
          busy={busy}
          mode={mode}
          resend={() =>
            run(() => sendCode(mode === "verify" ? "verify" : "reset"))
          }
        />
      </section>
    </main>
  );
}

function PasswordField({
  mode,
  change,
  busy,
}: {
  mode: Mode;
  change: (next: Mode) => void;
  busy: boolean;
}) {
  if (mode === "forgot" || mode === "verify") {
    return null;
  }
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <Label htmlFor="password">
          {mode === "reset" ? "New password" : "Password"}
        </Label>
        {mode === "login" && (
          <button
            className="text-primary text-xs hover:underline"
            disabled={busy}
            onClick={() => change("forgot")}
            type="button"
          >
            Forgot password?
          </button>
        )}
      </div>
      <Input
        autoComplete={mode === "login" ? "current-password" : "new-password"}
        id="password"
        minLength={mode === "login" ? 1 : 8}
        name="password"
        required
        type="password"
      />
      {mode !== "login" && (
        <p className="text-muted-foreground text-xs">
          Use at least 8 characters.
        </p>
      )}
    </div>
  );
}

function AuthNavigation({
  mode,
  busy,
  back,
  resend,
}: {
  mode: Mode;
  busy: boolean;
  back: () => void;
  resend: () => Promise<void>;
}) {
  const entry = mode === "login" || mode === "register";
  const code = mode === "verify" || mode === "reset";
  return (
    <div className="mt-5 flex justify-center gap-2 text-muted-foreground text-sm">
      {entry ? (
        <>
          {mode === "login" ? "New to Trellix?" : "Already have an account?"}
          <Link
            className="font-medium text-primary hover:underline"
            href={mode === "login" ? "/sign-up" : "/sign-in"}
          >
            {mode === "login" ? "Create account" : "Sign in"}
          </Link>
        </>
      ) : (
        <>
          {code ? (
            <button
              className="text-primary hover:underline"
              disabled={busy}
              onClick={resend}
              type="button"
            >
              Resend code
            </button>
          ) : null}
          <button
            className="hover:underline"
            disabled={busy}
            onClick={back}
            type="button"
          >
            Back to sign in
          </button>
        </>
      )}
    </div>
  );
}
