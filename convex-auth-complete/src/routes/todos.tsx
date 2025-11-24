import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { convexQuery } from "@convex-dev/react-query";
import { useMutation } from "convex/react";
import { Trash2, Plus, Check, X, Edit2 } from "lucide-react";

import { api } from "../../convex/_generated/api";
import { useState } from "react";
import { authClient } from "../utils/auth.client";

import type { Id } from "../../convex/_generated/dataModel";

export const Route = createFileRoute("/todos")({
  component: TodosPage,
  beforeLoad: async ({ context }) => {
    // Ensure user is authenticated
    await context.ensureUser();
  },
});

function TodosPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [newTodoTitle, setNewTodoTitle] = useState("");
  const [newTodoDescription, setNewTodoDescription] = useState("");
  const [editingId, setEditingId] = useState<Id<"todos"> | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDescription, setEditDescription] = useState("");

  // Fetch todos
  const { data: todos, isLoading } = useQuery(convexQuery(api.todos.list, {}));

  // Mutations using Convex React hooks
  const createMutation = useMutation(api.todos.create);
  const toggleMutation = useMutation(api.todos.toggle);
  const updateMutation = useMutation(api.todos.update);
  const deleteMutation = useMutation(api.todos.remove);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTodoTitle.trim()) return;

    try {
      await createMutation({
        title: newTodoTitle.trim(),
        description: newTodoDescription.trim() || undefined,
      });
      queryClient.invalidateQueries({ queryKey: [api.todos.list] });
      setNewTodoTitle("");
      setNewTodoDescription("");
    } catch (error) {
      console.error("Failed to create todo:", error);
    }
  };

  const handleEdit = (todo: any) => {
    setEditingId(todo._id);
    setEditTitle(todo.title);
    setEditDescription(todo.description || "");
  };

  const handleSaveEdit = async () => {
    if (!editingId || !editTitle.trim()) return;

    try {
      await updateMutation({
        id: editingId,
        title: editTitle.trim(),
        description: editDescription.trim() || undefined,
      });
      queryClient.invalidateQueries({ queryKey: [api.todos.list] });
      setEditingId(null);
      setEditTitle("");
      setEditDescription("");
    } catch (error) {
      console.error("Failed to update todo:", error);
    }
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setEditTitle("");
    setEditDescription("");
  };

  const handleSignOut = async () => {
    await authClient.signOut();
    router.navigate({ to: "/login" });
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-slate-900 via-slate-800 to-slate-900 flex items-center justify-center">
        <div className="text-white text-xl">Loading todos...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-900 via-slate-800 to-slate-900 py-12 px-4">
      <div className="max-w-3xl mx-auto">
        <div className="flex justify-between items-center mb-8">
          <h1 className="text-4xl font-bold text-white">My Todos</h1>
          <button
            onClick={handleSignOut}
            className="px-4 py-2 bg-slate-700 hover:bg-slate-600 text-white rounded-lg transition-colors"
          >
            Sign Out
          </button>
        </div>

        {/* Add Todo Form */}
        <div className="bg-slate-800/50 backdrop-blur-sm border border-slate-700 rounded-xl p-6 mb-8">
          <form onSubmit={handleCreate} className="space-y-4">
            <div>
              <input
                type="text"
                value={newTodoTitle}
                onChange={(e) => setNewTodoTitle(e.target.value)}
                placeholder="Todo title..."
                className="w-full px-4 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-cyan-500"
                required
              />
            </div>
            <div>
              <textarea
                value={newTodoDescription}
                onChange={(e) => setNewTodoDescription(e.target.value)}
                placeholder="Description (optional)..."
                rows={3}
                className="w-full px-4 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-cyan-500 resize-none"
              />
            </div>
            <button
              type="submit"
              className="flex items-center gap-2 px-4 py-2 bg-cyan-500 hover:bg-cyan-600 text-white font-semibold rounded-lg transition-colors shadow-lg shadow-cyan-500/50"
            >
              <Plus className="w-5 h-5" />
              Add Todo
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
            todos?.map((todo) => (
              <div
                key={todo._id}
                className="bg-slate-800/50 backdrop-blur-sm border border-slate-700 rounded-xl p-6 hover:border-cyan-500/50 transition-all"
              >
                {editingId === todo._id ? (
                  <div className="space-y-4">
                    <input
                      type="text"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      className="w-full px-4 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-cyan-500"
                    />
                    <textarea
                      value={editDescription}
                      onChange={(e) => setEditDescription(e.target.value)}
                      rows={3}
                      className="w-full px-4 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-cyan-500 resize-none"
                    />
                    <div className="flex gap-2">
                      <button
                        onClick={handleSaveEdit}
                        className="flex items-center gap-2 px-4 py-2 bg-cyan-500 hover:bg-cyan-600 text-white rounded-lg transition-colors"
                      >
                        <Check className="w-4 h-4" />
                        Save
                      </button>
                      <button
                        onClick={handleCancelEdit}
                        className="flex items-center gap-2 px-4 py-2 bg-slate-700 hover:bg-slate-600 text-white rounded-lg transition-colors"
                      >
                        <X className="w-4 h-4" />
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-start gap-4">
                    <button
                      onClick={() => {
                        toggleMutation({ id: todo._id });
                        queryClient.invalidateQueries({
                          queryKey: [api.todos.list],
                        });
                      }}
                      className={`mt-1 flex-shrink-0 w-6 h-6 rounded border-2 flex items-center justify-center transition-colors ${
                        todo.completed
                          ? "bg-cyan-500 border-cyan-500"
                          : "border-slate-500 hover:border-cyan-500"
                      }`}
                    >
                      {todo.completed && (
                        <Check className="w-4 h-4 text-white" />
                      )}
                    </button>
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
                    <div className="flex gap-2">
                      <button
                        onClick={() => handleEdit(todo)}
                        className="p-2 text-gray-400 hover:text-cyan-400 transition-colors"
                        title="Edit"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => {
                          deleteMutation({ id: todo._id });
                          queryClient.invalidateQueries({
                            queryKey: [api.todos.list],
                          });
                        }}
                        className="p-2 text-gray-400 hover:text-red-400 transition-colors"
                        title="Delete"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
