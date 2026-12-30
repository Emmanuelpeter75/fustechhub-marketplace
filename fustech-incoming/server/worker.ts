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
    return env.ASSETS!.fetch(request);
  },
};
