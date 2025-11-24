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
