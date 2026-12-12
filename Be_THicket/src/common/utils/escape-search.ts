export function escapeSearch(value?: string): string | undefined {
  return value ? value.replace(/[\\%_]/g, '\\$&') : undefined;
}
