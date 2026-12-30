import { b64urlDecode, b64urlEncode, sha256 } from './encoding';

// Encrypts small JSON values (login state, session) into cookie-safe strings using AES-GCM.
// The key is derived from SESSION_SECRET. Tokens never leave the server in readable form.

async function deriveKey(secret: string): Promise<CryptoKey> {
  const raw = await sha256(secret);
  return crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
}

export async function seal(data: unknown, secret: string): Promise<string> {
  const iv = new Uint8Array(12);
  crypto.getRandomValues(iv);
  const plaintext = new TextEncoder().encode(JSON.stringify(data));
  const ciphertext = new Uint8Array(
    await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await deriveKey(secret), plaintext),
  );
  const combined = new Uint8Array(iv.length + ciphertext.length);
  combined.set(iv, 0);
  combined.set(ciphertext, iv.length);
  return b64urlEncode(combined);
}

export async function unseal<T>(value: string, secret: string): Promise<T | null> {
  try {
    const bytes = b64urlDecode(value);
    const iv = bytes.slice(0, 12);
    const ciphertext = bytes.slice(12);
    const plaintext = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv },
      await deriveKey(secret),
      ciphertext,
    );
    return JSON.parse(new TextDecoder().decode(plaintext)) as T;
  } catch {
    return null;
  }
}
