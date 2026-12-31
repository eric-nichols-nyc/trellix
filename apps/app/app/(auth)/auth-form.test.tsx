import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { AuthForm } from "./auth-form";

const api = vi.hoisted(() => ({
  signIn: { email: vi.fn() },
  signUp: { email: vi.fn() },
  emailOtp: {
    sendVerificationOtp: vi.fn(),
    verifyEmail: vi.fn(),
    requestPasswordReset: vi.fn(),
    resetPassword: vi.fn(),
  },
}));
vi.mock("@/lib/auth/client", () => ({ authClient: api }));
afterEach(() => vi.resetAllMocks());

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

it("requires a valid email code on registration", async () => {
  api.signUp.email.mockResolvedValue({
    data: { user: { emailVerified: false } },
  });
  api.emailOtp.sendVerificationOtp.mockResolvedValue({ error: null });
  api.emailOtp.verifyEmail.mockResolvedValue({
    error: { message: "Invalid code" },
  });
  render(<AuthForm initial="register" />);
  fill("Full name", "Test Owner");
  fill("Email", "owner@example.test");
  fill("Password", "test input");
  click("Create account");
  await screen.findByLabelText("Verification code");
  expect(api.emailOtp.sendVerificationOtp).toHaveBeenCalledWith({
    email: "owner@example.test",
    type: "email-verification",
  });
  fill("Verification code", "123456");
  click("Verify email");
  expect(await screen.findByRole("alert")).toHaveTextContent("Invalid code");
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
