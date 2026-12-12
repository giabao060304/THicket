import { Reflector } from '@nestjs/core';

export const RequireAnyPermission = Reflector.createDecorator<readonly string[]>();
