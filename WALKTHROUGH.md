# Adding Authentication to TanStack Start + Convex

This walkthrough will guide you through adding Better Auth authentication to your TanStack Start application with Convex. We'll add GitHub OAuth authentication step by step.

## Overview

We'll be adding:

1. **Better Auth** dependencies
2. **Convex auth configuration** (backend)
3. **Client-side auth utilities**
4. **Server-side auth utilities**
5. **Auth routes and UI**
6. **Protected routes**
7. **User data in schema**
8. **Environment variables**

## Step 1: Install Dependencies

Add the required authentication packages with specific versions:

```bash
cd convex-auth-starting-point
pnpm add @convex-dev/auth@^0.0.90 @convex-dev/better-auth@0.9.7-alpha.0 better-auth@1.3.34
```

**Important:** `better-auth` must be pinned to version `1.3.34`. Using `^1.3.27` or newer versions (like `1.4.1`) will cause build errors because `@convex-dev/better-auth@0.9.7-alpha.0` is not compatible with `better-auth@1.4.1`.

Update your `package.json` scripts to include environment variable handling:

```json
{
  "scripts": {
    "dev": "npm-run-all --parallel dev:frontend dev:backend",
    "dev:frontend": "vite dev",
    "dev:backend": "convex dev --tail-logs",
    "build": "vite build",
    "serve": "vite preview",
    "test": "vitest run",
    "sync-env": "bash scripts/sync-env-to-convex.sh"
  }
}
```

## Step 2: Update Convex Configuration

Update `convex/convex.config.ts` to include Better Auth:

```typescript
import { defineApp } from "convex/server";
import betterAuth from "@convex-dev/better-auth/convex.config";

const app = defineApp();
app.use(betterAuth);

export default app;
```

## Step 3: Create Auth Configuration

Create `convex/auth.config.ts`:

```typescript
export default {
  providers: [
    {
      // This should be the Convex site URL where Better Auth routes are registered
      // Better Auth routes are registered in convex/http.ts and accessible via CONVEX_SITE_URL
      // The JWKS endpoint is at: ${CONVEX_SITE_URL}/api/auth/convex/jwks
      // For local dev, this will be something like: https://xxx.convex.site
      domain:
        process.env.CONVEX_SITE_URL ||
        process.env.URL ||
        "http://localhost:3000",
      applicationID: "convex",
    },
  ],
};
```

## Step 4: Create Auth Setup File

Create `convex/auth.ts`:

```typescript
import {
  createClient,
  GenericCtx,
  type AuthFunctions,
} from "@convex-dev/better-auth";
import { components, internal } from "./_generated/api";
import { query, QueryCtx } from "./_generated/server";
import type { Id, DataModel } from "./_generated/dataModel";
import schema from "./schema";

import { Infer } from "convex/values";
import { betterAuth } from "better-auth";
import { convex } from "@convex-dev/better-auth/plugins";

// Typesafe way to pass Convex functions defined in this file
const authFunctions: AuthFunctions = internal.auth;

// Initialize the component
export const authComponent = createClient<DataModel>(components.betterAuth, {
  authFunctions,
  triggers: {
    user: {
      onCreate: async (ctx, authUser) => {
        const userId = await ctx.db.insert("users", {
          createdAt: authUser.createdAt,
          email: authUser.email,
          updatedAt: authUser.updatedAt,
          displayUsername: authUser.displayUsername ?? "",
          image: authUser.image ?? "",
          name: authUser.name,
        });
        await authComponent.setUserId(ctx, authUser._id, userId);
      },
      onUpdate: async (ctx, authUser) => {
        await ctx.db.patch(authUser.userId as Id<"users">, {
          email: authUser.email,
          updatedAt: authUser.updatedAt,
          displayUsername: authUser.displayUsername ?? "",
          image: authUser.image ?? "",
          name: authUser.name,
        });
      },
      onDelete: async (ctx, authUser) => {
        await ctx.db.delete(authUser.userId as Id<"users">);
      },
    },
  },
});

// You'll want to replace this with an environment variable
const siteUrl = process.env.URL;

export const createAuth = (
  ctx: GenericCtx<DataModel>,
  { optionsOnly } = { optionsOnly: false }
) => {
  return betterAuth({
    // All auth requests will be proxied through your TanStack Start server
    baseURL: siteUrl,
    database: authComponent.adapter(ctx),

    // When createAuth is called just to generate options, we don't want to
    // log anything
    logger: {
      disabled: optionsOnly,
    },

    // GitHub OAuth authentication
    socialProviders: {
      github: {
        clientId: process.env.GITHUB_CLIENT_ID!,
        clientSecret: process.env.GITHUB_CLIENT_SECRET!,
      },
    },
    plugins: [
      // The Convex plugin is required
      convex(),
    ],
  });
};

export const { onCreate, onUpdate, onDelete } = authComponent.triggersApi();

// Example function for getting the current user
export const getCurrentUser = query({
  args: {},
  handler: async (ctx) => {
    return getCurrentUserConvex(ctx);
  },
});

export async function getCurrentUserConvex(ctx: QueryCtx) {
  // Get user data from Better Auth - email, name, image, etc.
  const user = await getBetterAuthUser(ctx);

  if (!user) {
    return null;
  }
  // Get user data from your application's database
  const userMetaData = await ctx.db.get(user.userId as Id<"users">);
  return {
    ...user,
    ...userMetaData,
  } as AppUser;
}

export type AppUser = Awaited<ReturnType<typeof getBetterAuthUser>> &
  Infer<typeof schema.tables.users.validator>;

function getBetterAuthUser(ctx: QueryCtx) {
  return authComponent.safeGetAuthUser(ctx);
}
```

## Step 5: Create HTTP Router for Auth

Create `convex/http.ts`:

```typescript
import { httpRouter } from "convex/server";
import { authComponent } from "./auth";
import { createAuth } from "./auth";

const http = httpRouter();

authComponent.registerRoutes(http, createAuth);

export default http;
```

## Step 6: Update Schema

Update `convex/schema.ts` to include auth tables and users:

```typescript
import { defineSchema, defineTable } from "convex/server";
import { authTables } from "@convex-dev/auth/server";
import { v } from "convex/values";

const schema = defineSchema({
  ...authTables,
  users: defineTable({
    displayUsername: v.optional(v.string()),
    createdAt: v.number(),
    image: v.optional(v.string()),
    name: v.optional(v.string()),
    email: v.string(),
    updatedAt: v.number(),
  }).searchIndex("search_email", {
    searchField: "email",
  }),
  todos: defineTable({
    userId: v.id("users"),
    title: v.string(),
    description: v.optional(v.string()),
    completed: v.boolean(),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_userId", ["userId"])
    .index("by_userId_completed", ["userId", "completed"]),
});

export default schema;
```

## Step 7: Update Todos to Use Auth

Update `convex/todos.ts` to require authentication and scope todos to users:

```typescript
import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { getCurrentUserConvex } from "./auth";

// Get all todos for the current user
export const list = query({
  args: {},
  handler: async (ctx) => {
    const user = await getCurrentUserConvex(ctx);
    if (!user) {
      throw new Error("Not authenticated");
    }

    const todos = await ctx.db
      .query("todos")
      .withIndex("by_userId", (q) => q.eq("userId", user.userId as any))
      .collect();

    return todos;
  },
});

// Get a single todo by ID
export const get = query({
  args: { id: v.id("todos") },
  handler: async (ctx, args) => {
    const user = await getCurrentUserConvex(ctx);
    if (!user) {
      throw new Error("Not authenticated");
    }

    const todo = await ctx.db.get(args.id);
    if (!todo) {
      return null;
    }

    // Ensure the todo belongs to the current user
    if (todo.userId !== user.userId) {
      throw new Error("Unauthorized");
    }

    return todo;
  },
});

// Create a new todo
export const create = mutation({
  args: {
    title: v.string(),
    description: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const user = await getCurrentUserConvex(ctx);
    if (!user) {
      throw new Error("Not authenticated");
    }

    const now = Date.now();
    const todoId = await ctx.db.insert("todos", {
      userId: user.userId as any,
      title: args.title,
      description: args.description,
      completed: false,
      createdAt: now,
      updatedAt: now,
    });

    return todoId;
  },
});

// Update a todo
export const update = mutation({
  args: {
    id: v.id("todos"),
    title: v.optional(v.string()),
    description: v.optional(v.string()),
    completed: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const user = await getCurrentUserConvex(ctx);
    if (!user) {
      throw new Error("Not authenticated");
    }

    const todo = await ctx.db.get(args.id);
    if (!todo) {
      throw new Error("Todo not found");
    }

    // Ensure the todo belongs to the current user
    if (todo.userId !== user.userId) {
      throw new Error("Unauthorized");
    }

    await ctx.db.patch(args.id, {
      ...(args.title !== undefined && { title: args.title }),
      ...(args.description !== undefined && { description: args.description }),
      ...(args.completed !== undefined && { completed: args.completed }),
      updatedAt: Date.now(),
    });
  },
});

// Delete a todo
export const remove = mutation({
  args: { id: v.id("todos") },
  handler: async (ctx, args) => {
    const user = await getCurrentUserConvex(ctx);
    if (!user) {
      throw new Error("Not authenticated");
    }

    const todo = await ctx.db.get(args.id);
    if (!todo) {
      throw new Error("Todo not found");
    }

    // Ensure the todo belongs to the current user
    if (todo.userId !== user.userId) {
      throw new Error("Unauthorized");
    }

    await ctx.db.delete(args.id);
  },
});

// Toggle todo completion status
export const toggle = mutation({
  args: { id: v.id("todos") },
  handler: async (ctx, args) => {
    const user = await getCurrentUserConvex(ctx);
    if (!user) {
      throw new Error("Not authenticated");
    }

    const todo = await ctx.db.get(args.id);
    if (!todo) {
      throw new Error("Todo not found");
    }

    // Ensure the todo belongs to the current user
    if (todo.userId !== user.userId) {
      throw new Error("Unauthorized");
    }

    await ctx.db.patch(args.id, {
      completed: !todo.completed,
      updatedAt: Date.now(),
    });
  },
});
```

## Step 8: Create Client-Side Auth Utilities

Create `src/utils/auth.client.ts`:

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

## Step 9: Create Server-Side Auth Utilities

Create `src/utils/auth.server.ts`:

````typescript
auth```

## Step 10: Update Environment Utilities

Update `src/utils/env.ts` to include auth-related environment variables:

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
````

## Step 11: Update Router

Update `src/router.tsx` to include auth setup:

```typescript
import React from "react";
import { redirect, createRouter } from "@tanstack/react-router";
import { ConvexQueryClient } from "@convex-dev/react-query";
import { ConvexProvider } from "convex/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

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
        <QueryClientProvider client={queryClient}>
          <ConvexProvider client={convexQueryClient.convexClient}>
            {children}
          </ConvexProvider>
        </QueryClientProvider>
      );
    },
  });

  return router;
};
```

## Step 12: Create Auth API Proxy Route

Create `src/routes/api/auth/$.ts`:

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

## Step 13: Create Login Page

Create `src/routes/login.tsx`:

````typescript
logi```

## Step 14: Create User Component

Create `src/components/User.tsx`:

```typescript
import { authClient } from "../utils/auth.client";
import { LogIn, LogOut } from "lucide-react";

export default function User() {
  const { data: session, isPending } = authClient.useSession();

  const handleSignIn = () => {
    authClient.signIn.social({
      provider: "github",
      callbackURL: window.location.pathname,
    });
  };

  const handleSignOut = async () => {
    await authClient.signOut();
  };

  if (isPending) {
    return (
      <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-gray-700/50">
        <div className="w-8 h-8 rounded-full bg-gray-600 animate-pulse" />
        <span className="text-gray-400 text-sm">Loading...</span>
      </div>
    );
  }

  if (!session?.user) {
    return (
      <button
        onClick={handleSignIn}
        className="flex items-center gap-2 px-4 py-2 bg-cyan-600 hover:bg-cyan-700 text-white font-medium rounded-lg transition-colors"
      >
        <LogIn size={18} />
        <span>Sign In</span>
      </button>
    );
  }

  return (
    <div className="flex items-center gap-3">
      {session.user.image && (
        <img
          src={session.user.image}
          alt={session.user.name || "User avatar"}
          className="w-10 h-10 rounded-full border-2 border-gray-600"
        />
      )}
      <button
        onClick={handleSignOut}
        className="flex items-center gap-2 px-4 py-2 bg-gray-700 hover:bg-gray-600 text-white font-medium rounded-lg transition-colors"
      >
        <LogOut size={18} />
        <span>Sign Out</span>
      </button>
    </div>
  );
}
````

## Step 15: Update Header Component

Update `src/components/Header.tsx` to include the User component:

```typescript
import { Link } from "@tanstack/react-router";

import { useState } from "react";
import { Home, Menu, StickyNote, Server, X } from "lucide-react";
import User from "./User";

export default function Header() {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <header className="p-4 flex items-center bg-gray-800 text-white shadow-lg">
        <button
          onClick={() => setIsOpen(true)}
          className="p-2 hover:bg-gray-700 rounded-lg transition-colors"
          aria-label="Open menu"
        >
          <Menu size={24} />
        </button>
        <h1 className="ml-4 text-xl font-semibold">
          <Link to="/">
            <img
              src="/tanstack-word-logo-white.svg"
              alt="TanStack Logo"
              className="h-10"
            />
          </Link>
        </h1>
      </header>

      <aside
        className={`fixed top-0 left-0 h-full w-80 bg-gray-900 text-white shadow-2xl z-50 transform transition-transform duration-300 ease-in-out flex flex-col ${
          isOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between p-4 border-b border-gray-700">
          <h2 className="text-xl font-bold">Navigation</h2>
          <button
            onClick={() => setIsOpen(false)}
            className="p-2 hover:bg-gray-800 rounded-lg transition-colors"
            aria-label="Close menu"
          >
            <X size={24} />
          </button>
        </div>

        <nav className="flex-1 p-4 overflow-y-auto">
          <Link
            to="/"
            onClick={() => setIsOpen(false)}
            className="flex items-center gap-3 p-3 rounded-lg hover:bg-gray-800 transition-colors mb-2"
            activeProps={{
              className:
                "flex items-center gap-3 p-3 rounded-lg bg-cyan-600 hover:bg-cyan-700 transition-colors mb-2",
            }}
          >
            <Home size={20} />
            <span className="font-medium">Home</span>
          </Link>

          <Link
            to="/todos"
            onClick={() => setIsOpen(false)}
            className="flex items-center gap-3 p-3 rounded-lg hover:bg-gray-800 transition-colors mb-2"
            activeProps={{
              className:
                "flex items-center gap-3 p-3 rounded-lg bg-cyan-600 hover:bg-cyan-700 transition-colors mb-2",
            }}
          >
            <StickyNote size={20} />
            <span className="font-medium">Todos</span>
          </Link>

          <Link
            to="/todos-ssr"
            onClick={() => setIsOpen(false)}
            className="flex items-center gap-3 p-3 rounded-lg hover:bg-gray-800 transition-colors mb-2"
            activeProps={{
              className:
                "flex items-center gap-3 p-3 rounded-lg bg-cyan-600 hover:bg-cyan-700 transition-colors mb-2",
            }}
          >
            <Server size={20} />
            <span className="font-medium">Todos (SSR)</span>
          </Link>
        </nav>

        <div className="p-4 border-t border-gray-700">
          <User />
        </div>
      </aside>
    </>
  );
}
```

## Step 16: Update Todos Routes to Require Auth

Update `src/routes/todos.tsx` to require authentication:

```typescript
// ... existing imports ...
import { authClient } from "../utils/auth.client";

export const Route = createFileRoute("/todos")({
  component: TodosPage,
  beforeLoad: async ({ context }) => {
    // Ensure user is authenticated
    await context.ensureUser();
  },
});

// ... rest of the component ...
// Add sign out button in the component
```

Update `src/routes/todos-ssr.tsx` similarly:

```typescript
// ... existing imports ...
import { createAuthenticatedConvexClient } from "../utils/auth.server";
import { authClient } from "../utils/auth.client";

// Update getTodos and addTodo to use createAuthenticatedConvexClient
// Update Route to include beforeLoad with ensureUser
```

Update `src/routes/api/todos.ts` to use authenticated client:

```typescript
// ... existing imports ...
import { createAuthenticatedConvexClient } from "../../utils/auth.server";
import { api } from "../../../convex/_generated/api";

export const Route = createFileRoute("/api/todos")({
  server: {
    handlers: {
      GET: async () => {
        try {
          const convex = await createAuthenticatedConvexClient();

          // Get current user
          const user = await convex.query(api.auth.getCurrentUser, {});
          if (!user) {
            return new Response(
              JSON.stringify({ error: "Not authenticated" }),
              { status: 401, headers: { "Content-Type": "application/json" } }
            );
          }

          // Get todos for the current user
          const todos = await convex.query(api.todos.list, {});

          return new Response(JSON.stringify(todos), {
            headers: { "Content-Type": "application/json" },
          });
        } catch (error: any) {
          console.error("Error fetching todos:", error);
          return new Response(
            JSON.stringify({ error: error.message || "Internal server error" }),
            { status: 500, headers: { "Content-Type": "application/json" } }
          );
        }
      },
    },
  },
});
```

## Step 17: Set Up Environment Variables

Create a `.env` file in the root directory:

```bash
VITE_CONVEX_URL=https://xxx.convex.cloud
VITE_CONVEX_SITE_URL=https://xxx.convex.site
URL=http://localhost:3000
GITHUB_CLIENT_ID=your_github_client_id
GITHUB_CLIENT_SECRET=your_github_client_secret
```

## Step 18: Set Up GitHub OAuth

1. Go to [GitHub Developer Settings](https://github.com/settings/developers)
2. Click "New OAuth App"
3. Set:
   - **Application name**: Your app name
   - **Homepage URL**: `http://localhost:3000` (or your production URL)
   - **Authorization callback URL**: `http://localhost:3000/api/auth/callback/github`
4. Copy the Client ID and Client Secret to your `.env` file

## Step 19: Sync Environment Variables to Convex

Create `scripts/sync-env-to-convex.sh`:

```bash
#!/bin/bash

# Script to sync environment variables from .env.local or .env to Convex
# Usage: ./scripts/sync-env-to-convex.sh or npm run sync-env

set -e  # Exit on any error

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(dirname "$SCRIPT_DIR")"

# Try .env.local first, then fall back to .env
if [ -f "$PROJECT_ROOT/.env.local" ]; then
    ENV_FILE=".env.local"
    ENV_PATH="$PROJECT_ROOT/$ENV_FILE"
elif [ -f "$PROJECT_ROOT/.env" ]; then
    ENV_FILE=".env"
    ENV_PATH="$PROJECT_ROOT/$ENV_FILE"
else
    echo "❌ Error: Neither .env.local nor .env file found in $PROJECT_ROOT"
    echo "Please create a .env.local or .env file with your environment variables."
    exit 1
fi

echo "🔄 Syncing environment variables from $ENV_FILE to Convex..."

# Check if convex is available
if ! command -v npx &> /dev/null; then
    echo "❌ Error: npx is not available. Please install Node.js and npm."
    exit 1
fi

# Counter for processed variables
count=0
skipped=0

echo "📁 Reading from: $ENV_PATH"
echo ""

# Read the .env.local file line by line
while IFS= read -r line || [ -n "$line" ]; do
    # Skip empty lines and comments
    if [[ -z "$line" || "$line" =~ ^[[:space:]]*# ]]; then
        continue
    fi

    # Check if line contains an equals sign
    if [[ "$line" =~ ^[[:space:]]*([A-Za-z_][A-Za-z0-9_]*)[[:space:]]*=[[:space:]]*(.*)[[:space:]]*$ ]]; then
        var_name="${BASH_REMATCH[1]}"
        var_value="${BASH_REMATCH[2]}"

        # Skip VITE_ variables (client-side only, exposed to browser)
        if [[ "$var_name" =~ ^VITE_ ]]; then
            echo "⏭️  Skipping VITE_ variable: $var_name (client-side only, not needed in Convex)"
            ((skipped++))
            continue
        fi

        # Skip CONVEX_SITE_URL (managed automatically by Convex)
        if [[ "$var_name" == "CONVEX_SITE_URL" ]]; then
            echo "⏭️  Skipping CONVEX_SITE_URL (managed automatically by Convex)"
            ((skipped++))
            continue
        fi

        # Variables that should be synced to Convex:
        # - URL (required by Better Auth for callbacks)
        # - GITHUB_CLIENT_ID (required by Better Auth)
        # - GITHUB_CLIENT_SECRET (required by Better Auth)
        # - CONVEX_URL (optional, server-side fallback)

        # Remove inline comments (everything after # including the space before it)
        if [[ "$var_value" =~ ^(.*[^[:space:]])[[:space:]]*#.*$ ]]; then
            var_value="${BASH_REMATCH[1]}"
        fi

        # Remove surrounding quotes if present
        if [[ "$var_value" =~ ^\"(.*)\"$ ]] || [[ "$var_value" =~ ^\'(.*)\'$ ]]; then
            var_value="${BASH_REMATCH[1]}"
        fi

        echo "🔧 Setting $var_name..."

        # Set the environment variable in Convex
        if npx convex env set "$var_name=$var_value"; then
            echo "✅ Successfully set $var_name"
            ((count++))
        else
            echo "❌ Failed to set $var_name"
            exit 1
        fi

        echo ""
    else
        echo "⚠️  Skipping invalid line: $line"
        ((skipped++))
    fi
done < "$ENV_PATH"

echo "🎉 Sync completed!"
echo "📊 Summary:"
echo "   - Variables set: $count"
echo "   - Lines skipped: $skipped"

if [ $count -eq 0 ]; then
    echo "⚠️  No valid environment variables found in $ENV_FILE"
    echo "Make sure your .env.local file contains variables in the format: VARIABLE_NAME=value"
fi
```

Make it executable:

```bash
chmod +x scripts/sync-env-to-convex.sh
```

Run it to sync environment variables:

```bash
pnpm run sync-env
```

## Step 20: Test the Application

1. Start Convex dev server:

   ```bash
   npx convex dev
   ```

2. Start the application:

   ```bash
   pnpm dev
   ```

3. Visit `http://localhost:3000`
4. Click "Sign In" in the navigation
5. You should be redirected to GitHub for OAuth
6. After authorizing, you'll be redirected back and logged in
7. Visit `/todos` to see your authenticated todos

## Summary

You've successfully added authentication to your TanStack Start + Convex application! The key components are:

- **Better Auth** handles OAuth and session management
- **Convex** stores user data and provides authenticated queries
- **Client-side** auth utilities sync tokens to the Convex client
- **Server-side** auth utilities extract tokens from cookies
- **Protected routes** use `ensureUser` to verify authentication
- **Todos** are scoped to the authenticated user

For more details, see the complete application in `convex-auth-complete/`.
