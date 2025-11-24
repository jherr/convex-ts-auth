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
