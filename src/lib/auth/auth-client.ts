import { createAuthClient } from "better-auth/react";

const serverFallbackBaseUrl =
  process.env.NEXT_PUBLIC_APP_URL ||
  (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : undefined);

export const authClient = createAuthClient({
  baseURL:
    typeof window !== "undefined"
      ? window.location.origin
      : serverFallbackBaseUrl,
});

export const { signIn, signUp, signOut, useSession } = authClient;
