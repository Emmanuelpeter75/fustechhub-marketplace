import { app } from './app';
import type { Env } from './env';

// Single Worker: API + auth routes go to the Hono server, everything else is the
// website served from dist/ via the ASSETS binding.
export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const { pathname } = new URL(request.url);
    // Match /api and /auth with or without a trailing slash.
    const isServerRoute =
      pathname === '/api' ||
      pathname.startsWith('/api/') ||
      pathname === '/auth' ||
      pathname.startsWith('/auth/');

    if (isServerRoute) {
      return app.fetch(request, env, ctx);
    }

    // Static SPA assets. The ASSETS binding is created by [assets] directory = "dist"
    // in wrangler.toml, but ONLY when dist/ exists with content at deploy time. If it
    // is missing (e.g. `wrangler deploy` ran before `pnpm build`), env.ASSETS is
    // undefined and a raw `env.ASSETS.fetch()` would throw an opaque 1101. Return a
    // clear diagnostic instead so the cause is obvious rather than a generic crash.
    if (!env.ASSETS) {
      console.error(
        '[worker] ASSETS binding is missing. Run `pnpm build` to create dist/ BEFORE `npx wrangler deploy`, then redeploy.',
      );
      return new Response(
        'Static site assets are not configured. Run `pnpm build`, then `npx wrangler deploy` again.',
        { status: 500, headers: { 'content-type': 'text/plain; charset=utf-8' } },
      );
    }

    return env.ASSETS.fetch(request);
  },
};
