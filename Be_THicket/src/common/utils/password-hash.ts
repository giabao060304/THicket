import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

const options = { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };
const saltLength = 16;
const digestLength = 32;
const hashFormat = 'scrypt-v1';

function derive(password: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, digestLength, options, (error, digest) => {
      if (error) reject(error);
      else resolve(digest);
    });
  });
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(saltLength);
  const digest = await derive(password, salt);
  return [hashFormat, salt.toString('hex'), digest.toString('hex')].join('$');
}

export async function verifyPassword(password: string, storedHash: string | null): Promise<boolean> {
  const match = /^scrypt-v1\$([a-f0-9]{32})\$([a-f0-9]{64})$/.exec(storedHash ?? '');
  const salt = match ? Buffer.from(match[1], 'hex') : Buffer.alloc(saltLength);
  const expected = match ? Buffer.from(match[2], 'hex') : Buffer.alloc(digestLength);
  const actual = await derive(password, salt);
  return timingSafeEqual(actual, expected) && match !== null;
}
