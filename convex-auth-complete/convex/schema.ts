import { defineSchema, defineTable } from 'convex/server'
import { authTables } from '@convex-dev/auth/server'
import { v } from 'convex/values'

const schema = defineSchema({
  ...authTables,
  users: defineTable({
    displayUsername: v.optional(v.string()),
    createdAt: v.number(),
    image: v.optional(v.string()),
    name: v.optional(v.string()),
    email: v.string(),
    updatedAt: v.number(),
  }).searchIndex('search_email', {
    searchField: 'email',
  }),
  todos: defineTable({
    userId: v.id('users'),
    title: v.string(),
    description: v.optional(v.string()),
    completed: v.boolean(),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index('by_userId', ['userId'])
    .index('by_userId_completed', ['userId', 'completed']),
})

export default schema

