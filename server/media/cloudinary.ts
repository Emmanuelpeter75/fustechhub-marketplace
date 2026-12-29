// Photo uploads through Cloudinary. The server checks each photo, then uploads it with a signed request.
// The API secret never leaves the server.
export const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export const PHOTO_MAX_BYTES = 2 * 1024 * 1024;

export class MediaError extends Error {}

export interface CloudinaryEnv {
  CLOUDINARY_CLOUD_NAME?: string;
  CLOUDINARY_API_KEY?: string;
  CLOUDINARY_API_SECRET?: string;
}

export function photoProblem(mime: string, bytes: number): string | null {
  if (!(PHOTO_TYPES as readonly string[]).includes(mime)) return 'Photos must be JPEG, PNG or WebP.';
  if (bytes <= 0 || bytes > PHOTO_MAX_BYTES) return 'Each photo must be 2 MB or smaller.';
  return null;
}

export async function sha1Hex(input: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(input));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

// Cloudinary signing: sort the parameters, join as key=value with &, append the secret, then SHA-1.
export async function cloudinarySignature(params: Record<string, string>, apiSecret: string): Promise<string> {
  const toSign = Object.keys(params).sort().map((k) => `${k}=${params[k]}`).join('&');
  return sha1Hex(toSign + apiSecret);
}

export async function uploadPhoto(
  env: CloudinaryEnv,
  file: Blob,
  folder: string,
  fetchImpl: typeof fetch = fetch,
): Promise<{ publicId: string; url: string; bytes: number }> {
  if (!env.CLOUDINARY_CLOUD_NAME || !env.CLOUDINARY_API_KEY || !env.CLOUDINARY_API_SECRET) {
    throw new MediaError('Photo upload is not configured yet.');
  }
  const timestamp = String(Math.floor(Date.now() / 1000));
  const signature = await cloudinarySignature({ folder, timestamp }, env.CLOUDINARY_API_SECRET);
  const form = new FormData();
  form.append('file', file);
  form.append('api_key', env.CLOUDINARY_API_KEY);
  form.append('timestamp', timestamp);
  form.append('folder', folder);
  form.append('signature', signature);

  const res = await fetchImpl(`https://api.cloudinary.com/v1_1/${env.CLOUDINARY_CLOUD_NAME}/image/upload`, { method: 'POST', body: form });
  if (!res.ok) throw new MediaError('The photo could not be uploaded. Please try again.');
  const json = (await res.json()) as { public_id?: string; secure_url?: string; bytes?: number };
  if (!json.public_id || !json.secure_url) throw new MediaError('The photo could not be uploaded. Please try again.');
  return { publicId: json.public_id, url: json.secure_url, bytes: Number(json.bytes ?? file.size) };
}

export function photoUrl(cloudName: string, publicId: string, width = 800): string {
  return `https://res.cloudinary.com/${cloudName}/image/upload/c_limit,w_${width},q_auto,f_auto/${publicId}`;
}
