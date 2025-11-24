# Installation Guide: Convex + Better Auth + TanStack Start

This guide walks through setting up a Convex + Better Auth integration in a TanStack Start application.

## Prerequisites

- Node.js 18+ and pnpm installed
- A GitHub account (for OAuth)
- A Convex account (sign up at [convex.dev](https://convex.dev))

## Step 1: Install Dependencies

```bash
pnpm install
```

## Step 2: Set Up Convex

1. **Initialize Convex:**

   ```bash
   npx convex dev
   ```

   This will:

   - Create a Convex project if you don't have one
   - Generate the `_generated` API files
   - Start the Convex development server
   - Display your Convex URLs in the terminal

2. **Note your Convex URLs:**
   After running `npx convex dev`, you'll see output like:
   ```
   Convex URL: https://xxx.convex.cloud
   Convex Site URL: https://xxx.convex.site
   ```
   Save these URLs - you'll need them in the next step.

## Step 3: Configure Environment Variables

### Local Environment Variables

Create a `.env.local` file in the project root (or `.env` if you prefer):

```bash
# Client-side variables (VITE_ prefix makes them available in browser)
VITE_CONVEX_URL=https://xxx.convex.cloud
VITE_CONVEX_SITE_URL=https://xxx.convex.site

# Application URL (required by Better Auth - will be synced to Convex)
URL=http://localhost:3000

# Better Auth secret (will be synced to Convex)
BETTER_AUTH_SECRET=your_random_secret_string

# GitHub OAuth credentials (will be synced to Convex)
GITHUB_CLIENT_ID=your_github_client_id
GITHUB_CLIENT_SECRET=your_github_client_secret

# Optional: Server-side Convex URL (will be synced to Convex if present)
CONVEX_URL=https://xxx.convex.cloud

# Note: CONVEX_SITE_URL is managed automatically by Convex - do not set it
```

### Environment Variable Breakdown

| Variable               | Local Only | Convex Only | Both | Description                                                            |
| ---------------------- | ---------- | ----------- | ---- | ---------------------------------------------------------------------- |
| `VITE_CONVEX_URL`      | ✅         | ❌          | ❌   | Convex deployment URL (client-side, browser accessible)                |
| `VITE_CONVEX_SITE_URL` | ✅         | ❌          | ❌   | Convex site URL (client-side, browser accessible)                      |
| `URL`                  | ❌         | ❌          | ✅   | Application URL (required by Better Auth in Convex, also used locally) |
| `BETTER_AUTH_SECRET`   | ❌         | ❌          | ✅   | Secret key for Better Auth encryption (required by Better Auth)        |
| `GITHUB_CLIENT_ID`     | ❌         | ✅          | ❌   | GitHub OAuth App Client ID (used by Better Auth in Convex)             |
| `GITHUB_CLIENT_SECRET` | ❌         | ✅          | ❌   | GitHub OAuth App Client Secret (used by Better Auth in Convex)         |
| `CONVEX_URL`           | ❌         | ❌          | ✅   | Server-side Convex URL (optional, falls back to `VITE_CONVEX_URL`)     |
| `CONVEX_SITE_URL`      | ❌         | ❌          | ❌   | Managed automatically by Convex (do not set manually)                  |

**Notes:**

- Variables with `VITE_` prefix are exposed to the browser and should only be in local `.env.local`
- `URL` must be set in both places: locally for your app and in Convex for Better Auth callbacks
- `CONVEX_SITE_URL` is automatically managed by Convex - do not set it manually
- The sync script (`pnpm run sync-env`) automatically syncs the correct variables to Convex

## Step 4: Set Up GitHub OAuth

1. Go to [GitHub Developer Settings](https://github.com/settings/developers)
2. Click "New OAuth App"
3. Fill in the form:
   - **Application name**: Your app name (e.g., "My Convex App")
   - **Homepage URL**: `http://localhost:3000` (or your production URL)
   - **Authorization callback URL**: `http://localhost:3000/api/auth/callback/github`
4. Click "Register application"
5. Copy the **Client ID** and generate a **Client Secret**
6. Add these to your `.env.local` file

## Step 5: Sync Environment Variables to Convex

Some environment variables need to be available in your Convex backend. Use the provided script:

```bash
pnpm run sync-env
```

This script automatically syncs the correct variables to Convex:

- ✅ Syncs: `URL`, `BETTER_AUTH_SECRET`, `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, `CONVEX_URL` (if present)
- ⏭️ Skips: `VITE_*` variables (client-side only, not needed in Convex)
- ⏭️ Skips: `CONVEX_SITE_URL` (managed automatically by Convex)

The script reads from `.env.local` (or `.env` if `.env.local` doesn't exist) and sets variables in Convex using `npx convex env set`.

**Manual alternative:**
If you prefer to set variables manually:

```bash
npx convex env set URL=http://localhost:3000
npx convex env set BETTER_AUTH_SECRET=your_random_secret_string
npx convex env set GITHUB_CLIENT_ID=your_client_id
npx convex env set GITHUB_CLIENT_SECRET=your_client_secret
```

**Note:** Generate a secure random string for `BETTER_AUTH_SECRET`. You can use:

```bash
openssl rand -base64 32
```

## Step 6: Verify Convex Schema

Ensure your `convex/schema.ts` includes the required tables:

```typescript
import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  users: defineTable({
    name: v.string(),
    email: v.string(),
    image: v.optional(v.string()),
    displayUsername: v.optional(v.string()),
    createdAt: v.number(),
    updatedAt: v.number(),
  }),
  // ... your other tables
});
```

## Step 7: Set Up Infrastructure Code

Create the following infrastructure files in your TanStack Start application:

### `src/utils/env.ts`

Environment variable helper that works in both SSR and client contexts:

```typescript
// Simple environment variable access
// In production, these should be set via environment variables
const getEnvVar = (key: string, defaultValue?: string): string => {
  if (import.meta.env.SSR) {
    return process.env[key] ?? defaultValue ?? "";
  }
  return import.meta.env[key] ?? defaultValue ?? "";
};

export const env = {
  VITE_CONVEX_URL: getEnvVar("VITE_CONVEX_URL", ""),
  VITE_CONVEX_SITE_URL: getEnvVar("VITE_CONVEX_SITE_URL", ""),
  URL: getEnvVar("URL", ""),
  GITHUB_CLIENT_ID: getEnvVar("GITHUB_CLIENT_ID", ""),
  GITHUB_CLIENT_SECRET: getEnvVar("GITHUB_CLIENT_SECRET", ""),
  BETTER_AUTH_SECRET: getEnvVar("BETTER_AUTH_SECRET", ""),
  CONVEX_DEPLOYMENT: getEnvVar("CONVEX_DEPLOYMENT", ""),
  CONVEX_URL: getEnvVar("CONVEX_URL", ""),
  CONVEX_SITE_URL: getEnvVar("CONVEX_SITE_URL", ""),
};
```

### `src/utils/auth.client.ts`

Client-side authentication utilities:

```typescript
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
```

### `src/utils/auth.server.ts`

Server-side authentication utilities:

```typescript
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
```

### `src/routes/api/auth/$.ts`

Auth API proxy route that forwards requests to Convex:

```typescript
import { createFileRoute } from "@tanstack/react-router";

export const reactStartHandler = (
  request: Request,
  opts?: { convexSiteUrl?: string; verbose?: boolean }
) => {
  const requestUrl = new URL(request.url);
  const convexSiteUrl = opts?.convexSiteUrl ?? process.env.VITE_CONVEX_SITE_URL;
  if (!convexSiteUrl) {
    throw new Error("VITE_CONVEX_SITE_URL is not set");
  }
  const nextUrl = `${convexSiteUrl}${requestUrl.pathname}${requestUrl.search}`;
  const headers = new Headers(request.headers);
  headers.set("accept-encoding", "application/json");
  return fetch(nextUrl, {
    method: request.method,
    headers,
    redirect: "manual",
    body: request.body,
    // @ts-expect-error - duplex is required for streaming request bodies in modern fetch
    duplex: "half",
  });
};

export const Route = createFileRoute("/api/auth/$")({
  server: {
    handlers: {
      GET: ({ request }) => {
        return reactStartHandler(request);
      },
      POST: ({ request }) => {
        return reactStartHandler(request);
      },
    },
  },
});
```

### `src/router.tsx`

Router configuration with Convex and authentication setup:

```typescript
import React from "react";
import { redirect, createRouter } from "@tanstack/react-router";
import { ConvexQueryClient } from "@convex-dev/react-query";
import { ConvexProvider } from "convex/react";
import { QueryClient } from "@tanstack/react-query";

import { routeTree } from "./routeTree.gen";

import { env } from "./utils/env";
import { authClient, getSessionToken } from "./utils/auth.client";

// Create a new router instance
export const getRouter = () => {
  const CONVEX_URL =
    env.VITE_CONVEX_URL || import.meta.env.VITE_CONVEX_URL || "";

  if (!CONVEX_URL) {
    throw new Error("VITE_CONVEX_URL is not set");
  }

  const convexQueryClient = new ConvexQueryClient(CONVEX_URL);

  const queryClient: QueryClient = new QueryClient({
    defaultOptions: {
      queries: {
        queryKeyHashFn: convexQueryClient.hashFn(),
        queryFn: convexQueryClient.queryFn(),
      },
    },
  });

  convexQueryClient.connect(queryClient);

  // Set up auth token fetcher for Convex client
  // The Convex React client uses a function that returns a Promise with the token
  convexQueryClient.convexClient.setAuth(async () => {
    const token = await getSessionToken();
    return token ?? undefined;
  });

  const router = createRouter({
    routeTree,
    defaultPreload: "intent",
    scrollRestoration: true,
    defaultStaleTime: 1,
    context: {
      queryClient,
      convexClient: convexQueryClient.convexClient,
      convexQueryClient,
      ensureUser: async () => {
        const session = await authClient.getSession();

        if (!session) {
          throw redirect({ to: "/login" });
        }

        return session;
      },
    },
    Wrap: ({ children }: { children: React.ReactNode }) => {
      return (
        <ConvexProvider client={convexQueryClient.convexClient}>
          {children}
        </ConvexProvider>
      );
    },
  });

  return router;
};
```

**Key points:**

- The router sets up Convex with automatic authentication token fetching
- The `ensureUser` helper in context allows routes to protect themselves
- The `Wrap` component provides Convex context to all routes

## Step 8: Start Development Servers

In separate terminals:

**Terminal 1 - Convex:**

```bash
npx convex dev
```

**Terminal 2 - TanStack Start:**

```bash
pnpm dev
```

The application will be available at `http://localhost:3000`.

## Step 9: Test Authentication

1. Navigate to `http://localhost:3000`
2. Click "Sign In" (or navigate to `/login`)
3. Click "Sign in with GitHub"
4. Authorize the application
5. You should be redirected back and authenticated

## Troubleshooting

### "VITE_CONVEX_URL is not set"

- Make sure your `.env.local` file exists and contains `VITE_CONVEX_URL`
- Restart your dev server after adding environment variables

### "Failed to get Convex token"

- Ensure `URL` is set correctly in both local env and Convex
- Verify the auth proxy route is working at `/api/auth/convex/token`

### "Not authenticated" errors

- Check that `GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET` are set in Convex
- Verify the GitHub OAuth callback URL matches your `URL` environment variable

### Environment variables not syncing

- Make sure you're running `pnpm run sync-env` from the project root
- Check that your `.env.local` file has the correct format (`VARIABLE_NAME=value`)
- Verify you're logged into Convex (`npx convex dev` should work)

## Production Deployment

When deploying to production:

1. **Set environment variables in your hosting platform:**

   - Set `VITE_CONVEX_URL` and `VITE_CONVEX_SITE_URL` as build-time variables
   - Set `URL` to your production URL (e.g., `https://yourdomain.com`)

2. **Update Convex environment variables:**

   ```bash
   npx convex env set URL=https://yourdomain.com
   npx convex env set GITHUB_CLIENT_ID=your_production_client_id
   npx convex env set GITHUB_CLIENT_SECRET=your_production_client_secret
   ```

3. **Update GitHub OAuth App:**

   - Add production callback URL: `https://yourdomain.com/api/auth/callback/github`

4. **Build and deploy:**
   ```bash
   pnpm build
   # Deploy using your hosting platform's instructions
   ```
