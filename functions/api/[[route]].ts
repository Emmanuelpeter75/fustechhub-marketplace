import { app } from '../../server/app';
import type { Env } from '../../server/env';

// Cloudflare Pages Function: routes every /api/* request to the Hono app.
// Without this, /api/* (and /auth/*) fall through to the static SPA and return the
// 404 "We couldn't find that page" — which is exactly the auth/login breakage.
export const onRequest: PagesFunction<Env> = (context) =>
  app.fetch(context.request, context.env, context as unknown as ExecutionContext);
