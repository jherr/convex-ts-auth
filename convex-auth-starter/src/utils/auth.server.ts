import { ConvexHttpClient } from "convex/browser";
import { getRequestHeader } from "@tanstack/react-start/server";

/**
 * Get the Convex JWT token from Better Auth
 * This fetches the token from Better Auth's /convex/token endpoint
 * which is the proper way to get the Convex JWT token
 *
 * @param baseURL - The base URL of the application (e.g., http://localhost:3000)
 * @param cookies - Optional cookie string to include in the request (for server-side)
 */
async function getConvexToken(
  baseURL: string,
  cookies?: string
): Promise<string | null> {
  try {
    const headers: HeadersInit = {
      "Content-Type": "application/json",
    };

    // Include cookies if provided (for server-side requests)
    if (cookies) {
      headers["Cookie"] = cookies;
    }

    const url = `${baseURL}/api/auth/convex/token`;
    const response = await fetch(url, {
      method: "GET",
      credentials: cookies ? "include" : "same-origin",
      headers,
    });

    if (!response.ok) {
      console.log(
        `Failed to get Convex token: ${response.status} ${response.statusText}`
      );
      return null;
    }

    const data = await response.json();
    if (data.token) {
      console.log("Successfully fetched Convex token");
      return data.token;
    }

    console.log("No token in response from Better Auth");
    return null;
  } catch (err) {
    console.error("Error fetching Convex token:", err);
    return null;
  }
}

/**
 * Create a Convex HTTP client with authentication
 * This helper sets up a Convex client with the auth token from Better Auth
 */
export async function createAuthenticatedConvexClient(): Promise<ConvexHttpClient> {
  const convex = new ConvexHttpClient(
    process.env.CONVEX_URL || process.env.VITE_CONVEX_URL!
  );
  const token = await getConvexToken(
    process.env.URL || "http://localhost:3000",
    getRequestHeader("cookie")
  );
  if (token) {
    convex.setAuth(token);
  }
  return convex;
}
