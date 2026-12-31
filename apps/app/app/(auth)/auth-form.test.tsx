import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { AuthForm } from "./auth-form";

const api = vi.hoisted(() => ({
  signIn: { email: vi.fn(), social: vi.fn() },
  signUp: { email: vi.fn() },
  emailOtp: {
    requestPasswordReset: vi.fn(),
    resetPassword: vi.fn(),
  },
}));
vi.mock("@/lib/auth/client", () => ({ authClient: api }));
afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

function fill(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}
function click(name: string) {
  fireEvent.click(screen.getByRole("button", { name }));
}

it("keeps invalid passwords out of the workspace and supports retry", async () => {
  api.signIn.email.mockResolvedValue({
    error: { code: "INVALID_EMAIL_OR_PASSWORD" },
  });
  render(<AuthForm initial="login" />);
  fill("Email", "owner@example.test");
  fill("Password", "test input");
  click("Sign in");
  expect(await screen.findByRole("alert")).toHaveTextContent("try again");
  expect(screen.getByRole("button", { name: "Sign in" })).toBeEnabled();
});

it("returns Google sign-in to this app and permits retry on failure", async () => {
  api.signIn.social.mockResolvedValue({ error: { message: "Unavailable" } });
  render(<AuthForm initial="login" />);
  click("Continue with Google");
  expect(await screen.findByRole("alert")).toHaveTextContent("try again");
  expect(api.signIn.social).toHaveBeenCalledExactlyOnceWith({
    provider: "google",
    callbackURL: `${window.location.origin}/w`,
  });
  expect(
    screen.getByRole("button", { name: "Continue with Google" })
  ).toBeEnabled();
});

it("opens a new workspace without a signup email challenge", async () => {
  const replace = vi.fn();
  vi.stubGlobal("location", { replace });
  api.signUp.email.mockResolvedValue({
    data: { token: "test-session", user: { emailVerified: false } },
  });
  render(<AuthForm initial="register" />);
  fill("Full name", "Test Owner");
  fill("Email", "owner@example.test");
  fill("Password", "test input");
  click("Create account");
  await waitFor(() => expect(replace).toHaveBeenCalledWith("/w"));
  expect(screen.queryByLabelText("Verification code")).toBeNull();
  expect(api.emailOtp.requestPasswordReset).not.toHaveBeenCalled();
});

it("stays on the form when signup returns no session", async () => {
  api.signUp.email.mockResolvedValue({ data: { token: null } });
  render(<AuthForm initial="register" />);
  fill("Full name", "Test Owner");
  fill("Email", "owner@example.test");
  fill("Password", "test input");
  click("Create account");
  expect(await screen.findByRole("alert")).toHaveTextContent("sign in");
});

it("requests a reset code and returns to sign-in after recovery", async () => {
  api.emailOtp.requestPasswordReset.mockResolvedValue({ error: null });
  api.emailOtp.resetPassword.mockResolvedValue({ error: null });
  render(<AuthForm initial="login" />);
  click("Forgot password?");
  fill("Email", "owner@example.test");
  click("Send reset code");
  await screen.findByLabelText("Verification code");
  fill("Verification code", "123456");
  fill("New password", "new test input");
  click("Reset password");
  expect(await screen.findByRole("status")).toHaveTextContent(
    "Password updated"
  );
  expect(api.emailOtp.resetPassword).toHaveBeenCalledWith({
    email: "owner@example.test",
    otp: "123456",
    password: "new test input",
  });
});
