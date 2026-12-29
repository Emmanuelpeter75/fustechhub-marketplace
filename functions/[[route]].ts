import { app } from '../server/app';
import type { Env } from '../server/env';

export const onRequest: PagesFunction<Env> = (context) =>
  app.fetch(context.request, context.env, context as unknown as ExecutionContext);
