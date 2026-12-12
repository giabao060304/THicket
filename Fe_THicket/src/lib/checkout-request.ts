export const checkoutUpstreamTimeoutMs = 35_000;

export function isCheckoutRequest(method: string | undefined, path: string): boolean {
  const verb = method?.toUpperCase();
  return (verb === 'POST' && /^(?:orders(?:\/quote)?|payments\/orders\/[a-f0-9-]+\/(?:cash|free|transfer))$/i.test(path)) ||
    (verb === 'PUT' && /^seat-holds\/cart\/[a-f0-9-]+$/i.test(path));
}
