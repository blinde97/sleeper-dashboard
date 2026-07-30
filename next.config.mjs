/** @type {import('next').NextConfig} */
const nextConfig = {
  // PGlite ships a WASM asset loaded via a relative URL at runtime; Next's
  // webpack bundling for server code mangles that path resolution. Treat it
  // (and postgres.js, which doesn't need bundling either) as external so
  // Node resolves them directly instead of through the webpack bundle. Only
  // relevant for local dev (DATABASE_URL=file:...) -- production uses
  // postgres.js against a real connection string.
  experimental: {
    serverComponentsExternalPackages: ["@electric-sql/pglite", "postgres"],
  },
};
export default nextConfig;
