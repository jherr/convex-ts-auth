export default {
  providers: [
    {
      // This should be the Convex site URL where Better Auth routes are registered
      // Better Auth routes are registered in convex/http.ts and accessible via CONVEX_SITE_URL
      // The JWKS endpoint is at: ${CONVEX_SITE_URL}/api/auth/convex/jwks
      // For local dev, this will be something like: https://xxx.convex.site
      domain: process.env.CONVEX_SITE_URL || process.env.URL || 'http://localhost:3000',
      applicationID: 'convex',
    },
  ],
}

