/**
 * Lightweight PIN hashing for the app lock (features 1–3). Pure + testable.
 *
 * This is a local screen-lock convenience, not cryptographic security — a fast salted
 * djb2-style hash is enough to avoid storing the PIN in plaintext on-device.
 */
const SALT = 'mspd-v1';

export function isValidPin(pin: string): boolean {
  return /^\d{4,8}$/.test(pin);
}

export function hashPin(pin: string): string {
  const input = `${SALT}:${pin}`;
  let h = 5381;
  for (let i = 0; i < input.length; i++) {
    h = ((h << 5) + h + input.charCodeAt(i)) >>> 0; // h*33 + c, keep unsigned 32-bit
  }
  return h.toString(16).padStart(8, '0');
}

export function verifyPin(pin: string, hash: string): boolean {
  return isValidPin(pin) && hashPin(pin) === hash;
}
