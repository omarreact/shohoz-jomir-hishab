declare module "*.css";
declare module "bootstrap/dist/js/bootstrap.bundle.min.js";

// Cloudflare Workers runtime module (resolved by workerd/vinext; absent under Node/Jest).
declare module "cloudflare:workers" {
  export const env: Record<string, unknown>;
}
