/**
 * Cloudflare Worker — atelier-artihub reverse proxy
 *
 * Routes:
 *   /api/*   → ALB backend
 *   /auth/*  → ALB backend
 *   /s/*     → ALB backend  (shareable links + /resolve JSON endpoint)
 *   *        → ALB frontend (SPA)
 *
 * ALB_ORIGIN is injected as a Cloudflare secret (no trailing slash):
 *   wrangler secret put ALB_ORIGIN
 *   value: http://ai-content-prod-alb-1199528778.us-east-1.elb.amazonaws.com
 */

const BACKEND_PREFIXES = ['/api/', '/auth/', '/s/'];

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;

    const isBackend = BACKEND_PREFIXES.some(
      (prefix) => path === prefix.slice(0, -1) || path.startsWith(prefix),
    );

    // Forward all requests (backend and frontend) to the ALB origin.
    // We preserve the original path, query string, method, headers and body.
    const targetUrl = env.ALB_ORIGIN + url.pathname + url.search;

    const proxied = new Request(targetUrl, {
      method: request.method,
      headers: request.headers,
      body: request.body,
      redirect: 'manual',
    });

    const response = await fetch(proxied);

    // For backend routes: pass the response back as-is (including 3xx).
    // For SPA routes: also pass back as-is; nginx on the frontend container
    // handles routing for unknown paths by returning index.html.
    return response;
  },
};
