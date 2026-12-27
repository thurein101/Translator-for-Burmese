import { createAuthClient } from "better-auth/react";

/**
 * Same-origin by default so local development and production share one config.
 * Credentials are included for cookie-based sessions.
 */
export const { signIn, signUp, signOut, useSession } = createAuthClient({
  fetchOptions: {
    credentials: "include",
  },
});
