# Convex + Better Auth + TanStack Start Demo

A comprehensive demonstration application showcasing how to integrate **Convex** (real-time database) and **Better Auth** (authentication) in a **TanStack Start** full-stack React application. This project demonstrates multiple server-side patterns and authentication flows.

## Features

- 🔐 **Better Auth Integration** - GitHub OAuth authentication with Convex backend
- 🗄️ **Convex Database** - Real-time database with type-safe queries and mutations
- ✅ **Todo Management** - Full CRUD operations for todos
- 🎨 **Modern UI** - Dark theme with Tailwind CSS
- 🔒 **Protected Routes** - Authentication-required routes with server-side validation
- 🚀 **Multiple Server Patterns** - Demonstrates:
  - **Client-side**: Convex React hooks with TanStack Query
  - **SSR Loaders**: Server-side data fetching during page load
  - **Server Functions**: RPC-style server functions with middleware
  - **API Routes**: RESTful API endpoints with authentication

## Setup

1. **Install dependencies:**

   ```bash
   pnpm install
   ```

2. **Set up Convex:**

   ```bash
   npx convex dev
   ```

   This will:

   - Create a Convex project if you don't have one
   - Generate the `_generated` API files
   - Start the Convex development server

3. **Configure environment variables:**

   Copy `.env.example` to `.env`:

   ```bash
   cp .env.example .env
   ```

   Then fill in the values. You can find the Convex URLs in your Convex dashboard after running `npx convex dev`.

   Required variables:

   - `VITE_CONVEX_URL` - Your Convex deployment URL (e.g., `https://xxx.convex.cloud`)
   - `VITE_CONVEX_SITE_URL` - Your Convex site URL (e.g., `https://xxx.convex.site`)
   - `URL` - Your application URL (e.g., `http://localhost:3000` for development)
   - `GITHUB_CLIENT_ID` - Your GitHub OAuth App Client ID (get from [GitHub Developer Settings](https://github.com/settings/developers))
   - `GITHUB_CLIENT_SECRET` - Your GitHub OAuth App Client Secret

   Optional variables (will fallback to VITE\_\* versions if not set):

   - `CONVEX_URL` - Server-side Convex URL
   - `CONVEX_SITE_URL` - Server-side Convex site URL

   **GitHub OAuth Setup:**
   1. Go to [GitHub Developer Settings](https://github.com/settings/developers)
   2. Click "New OAuth App"
   3. Set Authorization callback URL to: `http://localhost:3000/api/auth/callback/github` (or your production URL)
   4. Copy the Client ID and Client Secret to your `.env` file

5. **Sync environment variables to Convex:**
   
   Some environment variables need to be available in your Convex backend (like `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, and `URL`). Run:
   
   ```bash
   pnpm run sync-env
   ```
   
   This will sync non-VITE_ variables from your `.env` or `.env.local` file to Convex.

6. **Start the development server:**
   ```bash
   pnpm dev
   ```

## Project Structure

```
convex-auth/
├── convex/                    # Convex backend
│   ├── auth.ts               # Better Auth setup and user management
│   ├── auth.config.ts        # Auth configuration
│   ├── schema.ts             # Database schema (users, todos)
│   ├── todos.ts              # Todo queries and mutations
│   └── convex.config.ts      # Convex app configuration
├── src/
│   ├── routes/               # TanStack Router routes
│   │   ├── index.tsx         # Home page with navigation
│   │   ├── login.tsx         # Login/signup page
│   │   ├── todos.tsx         # Todos page (client-side, protected)
│   │   ├── todos-ssr.tsx     # Todos page (SSR + server functions)
│   │   └── api/
│   │       ├── auth/$.ts     # Auth API proxy route
│   │       └── todos.ts      # Todos API route (GET)
│   ├── utils/
│   │   ├── auth.client.ts    # Better Auth client configuration
│   │   └── env.ts            # Environment variable helpers
│   └── router.tsx            # Router with Convex provider setup
└── .env.example              # Environment variable template
```

## Authentication Flow

1. Users click "Sign in with GitHub" on `/login` page
2. User is redirected to GitHub for OAuth authorization
3. After authorization, GitHub redirects back to the app
4. Better Auth handles authentication and session management
5. Convex stores user data via auth triggers (`onCreate`, `onUpdate`, `onDelete`)
6. Session token is stored in cookies (`better-auth.convex_jwt`)
7. Protected routes use `ensureUser` context helper to verify authentication
8. Server-side code extracts session token from cookies for Convex queries
9. Todos are automatically scoped to the authenticated user

## Server-Side Patterns Demonstrated

### 1. Client-Side Pattern (`/todos`)
- Uses Convex React hooks (`useMutation`, `useQuery`)
- Real-time updates via Convex subscriptions
- TanStack Query integration for caching
- **File**: `src/routes/todos.tsx`

### 2. SSR Loader Pattern (`/todos-ssr`)
- Data fetched server-side during page load
- Uses `loader` function to fetch todos before rendering
- Session token extracted from request cookies
- **File**: `src/routes/todos-ssr.tsx`

### 3. Server Functions Pattern (`/todos-ssr`)
- RPC-style server functions using `createServerFn`
- Auth middleware extracts session token
- Console logs user ID before creating todos
- Type-safe input validation
- **File**: `src/routes/todos-ssr.tsx` (see `addTodo` function)

### 4. API Routes Pattern (`/api/todos`)
- RESTful API endpoint
- Handles GET requests
- Extracts session token from cookies
- Returns JSON response
- **File**: `src/routes/api/todos.ts`

## Database Schema

- **users** - User accounts (synced from Better Auth)
- **todos** - Todo items with:
  - `userId` - Reference to the user who owns the todo
  - `title` - Todo title
  - `description` - Optional description
  - `completed` - Completion status
  - `createdAt` - Creation timestamp
  - `updatedAt` - Last update timestamp

## API Reference

### Auth Functions

- `api.auth.getCurrentUser` - Get the current authenticated user

### Todo Functions

- `api.todos.list` - List all todos for the current user
- `api.todos.get` - Get a single todo by ID
- `api.todos.create` - Create a new todo
- `api.todos.update` - Update a todo
- `api.todos.remove` - Delete a todo
- `api.todos.toggle` - Toggle todo completion status

## Key Technologies

- **TanStack Start** - Full-stack React framework with SSR, server functions, and API routes
- **TanStack Router** - Type-safe file-based routing
- **TanStack Query** - Data fetching, caching, and synchronization
- **Convex** - Real-time backend-as-a-service with type-safe database
- **Better Auth** - Authentication library with Convex adapter
- **Tailwind CSS** - Utility-first CSS framework

## Development

### Running the Development Server

```bash
# Terminal 1: Start Convex dev server
npx convex dev

# Terminal 2: Start TanStack Start dev server
pnpm dev
```

The app will be available at `http://localhost:3000`.

### Testing Different Patterns

1. **Client-Side Pattern**: Visit `/todos` to see Convex React hooks in action
2. **SSR Pattern**: Visit `/todos-ssr` to see server-side rendering with loaders
3. **Server Functions**: Add a todo on `/todos-ssr` and check server console for user ID log
4. **API Route**: Test `/api/todos` endpoint (requires authentication cookies)

## Learn More

- [TanStack Start Docs](https://tanstack.com/start) - Full-stack React framework
- [Convex Docs](https://docs.convex.dev) - Real-time backend platform
- [Better Auth Docs](https://www.better-auth.com) - Authentication library
- [@convex-dev/better-auth](https://github.com/convex-dev/better-auth) - Convex adapter for Better Auth
