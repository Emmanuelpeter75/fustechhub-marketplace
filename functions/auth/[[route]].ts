import { app } from '../../server/app';
import type { Env } from '../../server/env';

// Cloudflare Pages Function: routes every /auth/* request (login, callback, logout)
// to the Hono app. Without this, /auth/login falls through to the static SPA and
// returns the 404 "We couldn't find that page" instead of redirecting to FUSTECHHub.
export const onRequest: PagesFunction<Env> = (context) =>
  app.fetch(context.request, context.env, context as unknown as ExecutionContext);
