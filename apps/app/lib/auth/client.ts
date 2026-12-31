"use client";

import { createAuthClient } from "@neon/auth/next";
import { toast } from "sonner";

const WHITESPACE = /\s+/;

export const authClient: ReturnType<typeof createAuthClient> =
  createAuthClient();

export async function getToken() {
  const { data, error } = await authClient.token();
  if (error) {
    throw new Error(
      "Your session could not be verified. Please sign in again."
    );
  }
  return data?.token ?? null;
}

export function useAuth() {
  const { data, isPending } = authClient.useSession();
  return { getToken, isLoaded: !isPending, isSignedIn: Boolean(data?.user) };
}

export function useUser() {
  const { data, isPending } = authClient.useSession();
  const user = data?.user;
  const [firstName, ...rest] = user?.name.trim().split(WHITESPACE) ?? [];
  return {
    isLoaded: !isPending,
    user: user
      ? {
          firstName,
          lastName: rest.join(" "),
          fullName: user.name,
          email: user.email,
          imageUrl: user.image?.startsWith("https://lh3.googleusercontent.com/")
            ? user.image
            : undefined,
        }
      : null,
  };
}

export async function signOut() {
  try {
    const { error } = await authClient.signOut();
    if (error) {
      throw error;
    }
    window.location.replace("/sign-in");
    return true;
  } catch {
    toast.error("Couldn’t sign out. Check your connection and try again.");
    return false;
  }
}
