# Usage Guide: Authentication Patterns

This guide demonstrates how to use authentication in a Convex + Better Auth + TanStack Start application. Each pattern includes clear code examples suitable for LLM consumption.

## Table of Contents

1. [Protect Routes](#protect-routes)
2. [Get User Info on a Page](#get-user-info-on-a-page)
3. [Make Authenticated Convex Calls from Client](#make-authenticated-convex-calls-from-client)
4. [Get Authenticated Convex Data in Route Loader](#get-authenticated-convex-data-in-route-loader)
5. [Make Authenticated Convex Calls in API Route](#make-authenticated-convex-calls-in-api-route)

---

## Protect Routes

Use the `beforeLoad` hook with `context.ensureUser()` to protect routes that require authentication.

### Example: Protected Route

```typescript
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/protected")({
  component: ProtectedPage,
  beforeLoad: async ({ context }) => {
    // This will redirect to /login if user is not authenticated
    await context.ensureUser();
  },
});

function ProtectedPage() {
  return <div>This page requires authentication</div>;
}
```

**Key Points:**

- `context.ensureUser()` throws a redirect to `/login` if no session exists
- Works for both SSR and client-side navigation
- The `ensureUser` helper is defined in `src/router.tsx`

---

## Get User Info on a Page

Use the `authClient.useSession()` hook to access user information in client components.

### Example: Display User Info

```typescript
import { createFileRoute } from "@tanstack/react-router";
import { authClient } from "../utils/auth.client";

export const Route = createFileRoute("/profile")({
  component: ProfilePage,
});

function ProfilePage() {
  const { data: session, isPending } = authClient.useSession();

  if (isPending) {
    return <div>Loading...</div>;
  }

  if (!session?.user) {
    return <div>Not signed in</div>;
  }

  return (
    <div>
      <h1>Profile</h1>
      <p>Name: {session.user.name}</p>
      <p>Email: {session.user.email}</p>
      {session.user.image && <img src={session.user.image} alt="Avatar" />}
    </div>
  );
}
```

**Key Points:**

- `authClient.useSession()` returns `{ data: session, isPending }`
- `session.user` contains: `name`, `email`, `image`, `id`
- Always check `isPending` and `session?.user` before accessing user data

---

## Make Authenticated Convex Calls from Client

Use Convex React hooks (`useQuery`, `useMutation`) with the Convex client configured in your router. Authentication is handled automatically via the token fetcher.

### Example: Client-Side Convex Query

```typescript
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { convexQuery } from "@convex-dev/react-query";
import { api } from "../../convex/_generated/api";

export const Route = createFileRoute("/todos")({
  component: TodosPage,
  beforeLoad: async ({ context }) => {
    await context.ensureUser();
  },
});

function TodosPage() {
  // This query is automatically authenticated via the router's token fetcher
  const { data: todos, isLoading } = useQuery(convexQuery(api.todos.list, {}));

  if (isLoading) return <div>Loading...</div>;

  return (
    <div>
      {todos?.map((todo) => (
        <div key={todo._id}>{todo.title}</div>
      ))}
    </div>
  );
}
```

### Example: Client-Side Convex Mutation

```typescript
import { useMutation } from "convex/react";
import { useQueryClient } from "@tanstack/react-query";
import { api } from "../../convex/_generated/api";

function CreateTodo() {
  const queryClient = useQueryClient();
  const createMutation = useMutation(api.todos.create);

  const handleCreate = async () => {
    await createMutation({
      title: "New Todo",
      description: "Description",
    });
    // Invalidate queries to refetch
    queryClient.invalidateQueries({ queryKey: [api.todos.list] });
  };

  return <button onClick={handleCreate}>Create Todo</button>;
}
```

**Key Points:**

- Convex React hooks automatically use the auth token set in `router.tsx`
- Use `convexQuery()` wrapper for TanStack Query integration
- Use `useMutation()` directly from `convex/react` for mutations
- Invalidate queries after mutations to trigger refetch

---

## Get Authenticated Convex Data in Route Loader

**Important:** Route loaders run on both server and client during soft navigation. You **MUST** use server functions (`createServerFn`) to fetch authenticated data, as loaders cannot directly access cookies on the client.

### Example: SSR Loader with Server Function

```typescript
import { createFileRoute } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { createAuthenticatedConvexClient } from "../utils/auth.server";
import { api } from "../../convex/_generated/api";

// Server function to fetch todos
const getTodos = createServerFn({
  method: "GET",
}).handler(async () => {
  // This runs only on the server and has access to cookies
  const client = await createAuthenticatedConvexClient();
  const todos = await client.query(api.todos.list, {});
  return todos;
});

export const Route = createFileRoute("/todos-ssr")({
  component: TodosSSRPage,
  loader: async () => {
    // Call the server function - this works on both server and client
    const todos = await getTodos();
    return { todos };
  },
  beforeLoad: async ({ context }) => {
    await context.ensureUser();
  },
});

function TodosSSRPage() {
  const { todos } = Route.useLoaderData();
  return (
    <div>
      {todos?.map((todo) => (
        <div key={todo._id}>{todo.title}</div>
      ))}
    </div>
  );
}
```

**Key Points:**

- **Always use `createServerFn` for authenticated data in loaders**
- Server functions have access to request cookies via `getRequestHeader("cookie")`
- `createAuthenticatedConvexClient()` extracts the auth token from cookies
- Loaders can call server functions, which handle auth automatically

### Example: Server Function with Input Validation

```typescript
import { createServerFn } from "@tanstack/react-start";
import { createAuthenticatedConvexClient } from "../utils/auth.server";
import { api } from "../../convex/_generated/api";

const createTodo = createServerFn({
  method: "POST",
})
  .inputValidator((data: { title: string; description?: string }) => ({
    title: data.title,
    description: data.description,
  }))
  .handler(async (ctx) => {
    const convex = await createAuthenticatedConvexClient();

    // Verify user is authenticated
    const user = await convex.query(api.auth.getCurrentUser, {});
    if (!user) {
      throw new Error("Not authenticated");
    }

    // Create the todo
    const todoId = await convex.mutation(api.todos.create, {
      title: ctx.data.title,
      description: ctx.data.description,
    });

    return { success: true, todoId };
  });

// Use in component:
async function handleSubmit() {
  await createTodo({
    data: {
      title: "New Todo",
      description: "Description",
    },
  });
}
```

---

## Make Authenticated Convex Calls in API Route

API routes run only on the server and can directly use `createAuthenticatedConvexClient()`.

### Example: API Route Handler

```typescript
import { createFileRoute } from "@tanstack/react-router";
import { json } from "@tanstack/react-start";
import { createAuthenticatedConvexClient } from "../../utils/auth.server";
import { api } from "../../../convex/_generated/api";

export const Route = createFileRoute("/api/todos")({
  server: {
    handlers: {
      GET: async () => {
        try {
          // Get authenticated Convex client
          const convex = await createAuthenticatedConvexClient();

          // Verify user is authenticated
          const user = await convex.query(api.auth.getCurrentUser, {});
          if (!user) {
            return json({ error: "Not authenticated" }, { status: 401 });
          }

          // Fetch data
          const todos = await convex.query(api.todos.list, {});

          // Return JSON response
          return json(todos);
        } catch (error: any) {
          return json(
            { error: error.message || "Internal server error" },
            { status: 500 }
          );
        }
      },
    },
  },
});
```

### Example: API Route with POST Handler

```typescript
import { createFileRoute } from "@tanstack/react-router";
import { json } from "@tanstack/react-start";
import { createAuthenticatedConvexClient } from "../../utils/auth.server";
import { api } from "../../../convex/_generated/api";

export const Route = createFileRoute("/api/todos")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const convex = await createAuthenticatedConvexClient();
        const user = await convex.query(api.auth.getCurrentUser, {});

        if (!user) {
          return json({ error: "Not authenticated" }, { status: 401 });
        }

        const body = await request.json();
        const todoId = await convex.mutation(api.todos.create, {
          title: body.title,
          description: body.description,
        });

        return json({ success: true, todoId }, { status: 201 });
      },
    },
  },
});
```

**Key Points:**

- API routes run only on the server
- Use `createAuthenticatedConvexClient()` directly (no server function needed)
- Always verify user exists with `api.auth.getCurrentUser`
- Return proper HTTP status codes (401 for unauthorized, 500 for errors)

---

## Summary of Patterns

| Pattern                      | Location     | Auth Method                                           | Use Case                    |
| ---------------------------- | ------------ | ----------------------------------------------------- | --------------------------- |
| **Route Protection**         | `beforeLoad` | `context.ensureUser()`                                | Protect entire routes       |
| **User Info (Client)**       | Component    | `authClient.useSession()`                             | Display user info in UI     |
| **Convex Query (Client)**    | Component    | Convex hooks + router token                           | Client-side data fetching   |
| **Convex Mutation (Client)** | Component    | Convex hooks + router token                           | Client-side mutations       |
| **SSR Data Fetching**        | Loader       | Server function + `createAuthenticatedConvexClient()` | Server-side data in loaders |
| **API Route**                | API handler  | `createAuthenticatedConvexClient()`                   | REST API endpoints          |

## Common Utilities

### `createAuthenticatedConvexClient()`

Located in `src/utils/auth.server.ts`. Creates a Convex HTTP client with authentication token from cookies.

```typescript
import { createAuthenticatedConvexClient } from "../utils/auth.server";

const convex = await createAuthenticatedConvexClient();
const user = await convex.query(api.auth.getCurrentUser, {});
```

### `authClient`

Located in `src/utils/auth.client.ts`. Better Auth React client for client-side auth operations.

```typescript
import { authClient } from "../utils/auth.client";

// Get session
const { data: session } = authClient.useSession();

// Sign in
authClient.signIn.social({ provider: "github", callbackURL: "/" });

// Sign out
await authClient.signOut();
```
