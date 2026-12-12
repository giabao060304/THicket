import { AsyncLocalStorage } from 'node:async_hooks';
import { randomUUID } from 'node:crypto';

const requestIds = new AsyncLocalStorage<string>();

export function requestIdMiddleware(
  _request: unknown,
  response: { setHeader(name: string, value: string): unknown },
  next: () => void,
): void {
  const id = randomUUID();
  response.setHeader('X-Request-Id', id);
  requestIds.run(id, next);
}

export function getRequestId(): string | undefined {
  return requestIds.getStore();
}
