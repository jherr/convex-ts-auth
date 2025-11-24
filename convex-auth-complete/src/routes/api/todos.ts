import { createFileRoute } from "@tanstack/react-router";
import { api } from "../../../convex/_generated/api";
import { createAuthenticatedConvexClient } from "../../utils/auth.server";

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
