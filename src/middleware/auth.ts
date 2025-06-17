import { createMiddleware } from 'hono/factory';
import { jwt } from 'hono/jwt';
import type { Env } from '../index';

export const jwtAuth = createMiddleware<{ Bindings: Env }>(async (c, next) => {
  const middleware = jwt({ secret: c.env.JWT_SECRET });
  return middleware(c, next);
});
