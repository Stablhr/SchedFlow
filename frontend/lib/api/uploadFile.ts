import type {UploadSignature} from './myTaskApi';

// Browser -> Cloudinary directly (different host, no cookies), so not through httpClient.
export async function uploadFile(file: File, s: UploadSignature) {
  const body = new FormData();
  body.append('file', file);
  body.append('api_key', s.apiKey);
  body.append('timestamp', String(s.timestamp));
  body.append('signature', s.signature);
  body.append('folder', s.folder);
  body.append('type', s.type);
  const res = await fetch(
    `https://api.cloudinary.com/v1_1/${s.cloudName}/auto/upload`,
    {method: 'POST', body}
  );
  const json = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error(json?.error?.message ?? `Upload of ${file.name} failed.`);
  }
  return {
    publicId: json.public_id as string,
    resourceType: json.resource_type as 'image' | 'raw',
    name: file.name
  };
}
