export function getPayosCredentials() {
  const { PAYOS_CLIENT_ID, PAYOS_API_KEY, PAYOS_CHECKSUM_KEY } = process.env;
  if (!PAYOS_CLIENT_ID || !PAYOS_API_KEY || !PAYOS_CHECKSUM_KEY) return undefined;
  return { clientId: PAYOS_CLIENT_ID, apiKey: PAYOS_API_KEY, checksumKey: PAYOS_CHECKSUM_KEY };
}

export function getPayosRedirects() {
  const { PAYOS_RETURN_URL, PAYOS_CANCEL_URL } = process.env;
  if (!PAYOS_RETURN_URL || !PAYOS_CANCEL_URL) return undefined;
  const secureUrl = (value: string) => URL.canParse(value) && new URL(value).protocol === 'https:';
  if (!secureUrl(PAYOS_RETURN_URL) || !secureUrl(PAYOS_CANCEL_URL)) return undefined;
  return { returnUrl: PAYOS_RETURN_URL, cancelUrl: PAYOS_CANCEL_URL };
}
