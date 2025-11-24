import { createAuthClient } from "better-auth/react";
import { convexClient } from "@convex-dev/better-auth/client/plugins";

/**
 * Get the Convex JWT token from Better Auth
 * Better Auth Convex plugin provides a /convex/token endpoint to get the JWT
 * This is the proper way to get the Convex JWT token for client-side use
 */
async function getSessionToken(): Promise<string | null> {
  if (typeof document === "undefined") return null;

  try {
    // Check if we have a session first
    const session = await authClient.getSession();
    if (!session) {
      return null;
    }

    // Fetch the Convex JWT token from Better Auth
    // The Convex plugin exposes this at /api/auth/convex/token
    const baseURL =
      typeof window !== "undefined"
        ? window.location.origin
        : "http://localhost:3000";
    const response = await fetch(`${baseURL}/api/auth/convex/token`, {
      method: "GET",
      credentials: "include", // Include cookies
      headers: {
        "Content-Type": "application/json",
      },
    });

    if (!response.ok) {
      return null;
    }

    const data = await response.json();
    return data.token || null;
  } catch (err) {
    return null;
  }
}

// Create the auth client with Convex plugin
// Note: The convexClient plugin is required for Better Auth to work with Convex,
// but we still need to manually sync the token to the Convex client
export const authClient = createAuthClient({
  plugins: [convexClient()],
});

// Export the token getter so it can be used elsewhere
export { getSessionToken };
