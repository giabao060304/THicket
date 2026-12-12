export const newsWriteLimit = 700_000;
export const newsWriteTimeoutMs = 30_000;

export function isNewsWrite(method: string | undefined, path: string) {
  const verb = method?.toUpperCase();
  return (verb === 'POST' && path === 'news') || (verb === 'PUT' && /^news\/[a-f0-9-]+$/i.test(path));
}
