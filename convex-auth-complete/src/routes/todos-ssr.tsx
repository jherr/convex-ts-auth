import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useState, useCallback } from "react";
import { createServerFn } from "@tanstack/react-start";
import { Plus } from "lucide-react";

import { api } from "../../convex/_generated/api";
import { createAuthenticatedConvexClient } from "../utils/auth.server";
import { authClient } from "../utils/auth.client";

const getTodos = createServerFn({
  method: "GET",
}).handler(async () => {
  const client = await createAuthenticatedConvexClient();
  const todos = await client.query(api.todos.list, {});
  return todos;
});

// Server function to add a todo
const addTodo = createServerFn({
  method: "POST",
})
  .inputValidator((data: { title: string; description?: string }) => ({
    title: data.title,
    description: data.description,
  }))
  .handler(async (ctx) => {
    const convex = await createAuthenticatedConvexClient();

    // Get current user to log user ID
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

export const Route = createFileRoute("/todos-ssr")({
  component: TodosSSRPage,
  loader: async () => {
    const todos = await getTodos();
    return { todos };
  },
  beforeLoad: async ({ context }) => {
    // Ensure user is authenticated
    await context.ensureUser();
  },
});

function TodosSSRPage() {
  const router = useRouter();
  const { todos } = Route.useLoaderData();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { data: session } = authClient.useSession();

  const handleSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (!title.trim()) return;

      setIsSubmitting(true);
      try {
        await addTodo({
          data: {
            title: title.trim(),
            description: description.trim() || undefined,
          },
        });
        setTitle("");
        setDescription("");
        // Invalidate router to refetch data
        router.invalidate();
      } catch (error) {
        console.error("Failed to add todo:", error);
      } finally {
        setIsSubmitting(false);
      }
    },
    [title, description, router]
  );

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-900 via-slate-800 to-slate-900 py-12 px-4">
      <div className="max-w-3xl mx-auto">
        <div className="mb-8">
          <h1 className="text-4xl font-bold text-white mb-2">
            Todos (SSR + Server Functions)
          </h1>
          <p className="text-gray-400">
            This page demonstrates SSR loaders and server functions. Check the
            server console to see the user ID logged when adding todos.
          </p>
          {session?.user && (
            <p className="text-sm text-gray-500 mt-2">
              Logged in as: {session.user.name}
            </p>
          )}
        </div>

        {/* Add Todo Form */}
        <div className="bg-slate-800/50 backdrop-blur-sm border border-slate-700 rounded-xl p-6 mb-8">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Todo title..."
                className="w-full px-4 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-cyan-500"
                required
              />
            </div>
            <div>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Description (optional)..."
                rows={3}
                className="w-full px-4 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-cyan-500 resize-none"
              />
            </div>
            <button
              type="submit"
              disabled={isSubmitting}
              className="flex items-center gap-2 px-4 py-2 bg-cyan-500 hover:bg-cyan-600 text-white font-semibold rounded-lg transition-colors shadow-lg shadow-cyan-500/50 disabled:opacity-50"
            >
              <Plus className="w-5 h-5" />
              {isSubmitting ? "Adding..." : "Add Todo"}
            </button>
          </form>
        </div>

        {/* Todos List */}
        <div className="space-y-4">
          {todos && todos.length === 0 ? (
            <div className="text-center py-12 text-gray-400">
              <p className="text-xl mb-2">No todos yet</p>
              <p className="text-sm">Create your first todo above!</p>
            </div>
          ) : (
            todos?.map((todo: any) => (
              <div
                key={todo._id}
                className="bg-slate-800/50 backdrop-blur-sm border border-slate-700 rounded-xl p-6 hover:border-cyan-500/50 transition-all"
              >
                <div className="flex items-start gap-4">
                  <div
                    className={`mt-1 shrink-0 w-6 h-6 rounded border-2 flex items-center justify-center ${
                      todo.completed
                        ? "bg-cyan-500 border-cyan-500"
                        : "border-slate-500"
                    }`}
                  >
                    {todo.completed && (
                      <svg
                        className="w-4 h-4 text-white"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M5 13l4 4L19 7"
                        />
                      </svg>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3
                      className={`text-lg font-semibold mb-1 ${
                        todo.completed
                          ? "text-gray-500 line-through"
                          : "text-white"
                      }`}
                    >
                      {todo.title}
                    </h3>
                    {todo.description && (
                      <p
                        className={`text-sm ${
                          todo.completed ? "text-gray-600" : "text-gray-400"
                        }`}
                      >
                        {todo.description}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
