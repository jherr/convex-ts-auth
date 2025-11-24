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
