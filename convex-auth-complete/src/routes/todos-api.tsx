import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";

export const Route = createFileRoute("/todos-api")({
  component: TodosApiPage,
  beforeLoad: async ({ context }) => {
    // Ensure user is authenticated
    await context.ensureUser();
  },
});

interface Todo {
  _id: string;
  title: string;
  description?: string;
  completed: boolean;
  createdAt: number;
  updatedAt: number;
}

async function fetchTodos(): Promise<Todo[]> {
  const response = await fetch("/api/todos", {
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
    },
  });

  if (!response.ok) {
    if (response.status === 401) {
      throw new Error("Not authenticated");
    }
    throw new Error(`Failed to fetch todos: ${response.statusText}`);
  }

  return response.json();
}

function TodosApiPage() {
  const {
    data: todos,
    isLoading,
    error,
  } = useQuery({
    queryKey: ["todos-api"],
    queryFn: fetchTodos,
  });

  if (isLoading) {
    return (
      <div className="min-h-screen bg-linear-to-b from-slate-900 via-slate-800 to-slate-900 flex items-center justify-center">
        <div className="text-white text-xl">Loading todos...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-linear-to-b from-slate-900 via-slate-800 to-slate-900 flex items-center justify-center">
        <div className="text-red-400 text-xl">
          Error:{" "}
          {error instanceof Error ? error.message : "Failed to load todos"}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-linear-to-b from-slate-900 via-slate-800 to-slate-900 py-12 px-4">
      <div className="max-w-3xl mx-auto">
        <div className="mb-8">
          <h1 className="text-4xl font-bold text-white mb-2">Todos API</h1>
          <p className="text-gray-400 text-sm">
            Fetched from{" "}
            <code className="bg-slate-700 px-2 py-1 rounded">/api/todos</code>
          </p>
        </div>

        {/* Todos List */}
        <div className="space-y-4">
          {todos && todos.length === 0 ? (
            <div className="text-center py-12 text-gray-400">
              <p className="text-xl mb-2">No todos yet</p>
              <p className="text-sm">Create todos from the main Todos page!</p>
            </div>
          ) : (
            todos?.map((todo) => (
              <div
                key={todo._id}
                className="bg-slate-800/50 backdrop-blur-sm border border-slate-700 rounded-xl p-6"
              >
                <h3
                  className={`text-lg font-semibold mb-1 ${
                    todo.completed ? "text-gray-500 line-through" : "text-white"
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
            ))
          )}
        </div>
      </div>
    </div>
  );
}
