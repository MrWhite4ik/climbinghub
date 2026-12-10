import {
  createParamDecorator,
  Inject,
  Injectable,
  type ExecutionContext,
  type NestMiddleware,
} from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { APP_CONFIG } from '../app-config.token.js';
import type { AppConfig } from '../config.js';

type RequestWithUser = Request & { userId?: string };

/**
 * Until accounts exist (roadmap phase 6), every request belongs to one
 * development user. Phase 6 replaces this middleware with real sign-in;
 * controllers keep using `@CurrentUserId()`.
 */
@Injectable()
export class DevUserMiddleware implements NestMiddleware {
  constructor(@Inject(APP_CONFIG) private readonly config: AppConfig) {}

  use(req: RequestWithUser, _res: Response, next: NextFunction): void {
    req.userId = this.config.devUserId;
    next();
  }
}

export const CurrentUserId = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): string => {
    const userId = ctx.switchToHttp().getRequest<RequestWithUser>().userId;
    if (!userId)
      throw new Error('No user on the request: is DevUserMiddleware applied?');
    return userId;
  },
);
