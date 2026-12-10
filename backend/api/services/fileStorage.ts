import {v2 as cloudinary} from 'cloudinary';
import {env} from '../config/env';

// The only module that talks to Cloudinary. Files are private (type 'authenticated').
export type ResourceType = 'image' | 'raw';
const TYPE = 'authenticated' as const;

let configured = false;
function sdk() {
  if (!configured) {
    cloudinary.config({cloud_name: env.CLOUDINARY_CLOUD_NAME, api_key: env.CLOUDINARY_API_KEY, api_secret: env.CLOUDINARY_API_SECRET, secure: true});
    configured = true;
  }
  return cloudinary;
}

const isNotFound = (e: any) => e?.error?.http_code === 404 || e?.http_code === 404 || /not found/i.test(e?.error?.message ?? e?.message ?? '');

export const fileStorage = {
  isConfigured: () => Boolean(env.CLOUDINARY_CLOUD_NAME && env.CLOUDINARY_API_KEY && env.CLOUDINARY_API_SECRET),

  signUpload(folder: string) {
    const timestamp = Math.round(Date.now() / 1000);
    const signature = sdk().utils.api_sign_request({timestamp, folder, type: TYPE}, env.CLOUDINARY_API_SECRET!);
    return {cloudName: env.CLOUDINARY_CLOUD_NAME!, apiKey: env.CLOUDINARY_API_KEY!, timestamp, signature, folder, type: TYPE};
  },

  // Cloudinary's own record. With dynamic folders the folder is asset_folder, not a public_id prefix.
  async inspect(publicId: string, resourceType: ResourceType): Promise<{bytes: number; format: string; folder: string} | null> {
    let res;
    try {
      res = await sdk().api.resource(publicId, {resource_type: resourceType, type: TYPE});
    } catch (e) {
      if (isNotFound(e)) return null;
      throw e;
    }
    const slash = publicId.lastIndexOf('/');
    const dot = publicId.lastIndexOf('.');
    // Raw files have no format field; their public_id keeps the extension. A renamed raw file passes by extension: Cloudinary does not inspect raw content.
    const format = resourceType === 'raw' ? (dot > slash ? publicId.slice(dot + 1).toLowerCase() : '') : String(res.format ?? '').toLowerCase();
    return {bytes: Number(res.bytes), format, folder: res.asset_folder ?? publicId.slice(0, Math.max(slash, 0))};
  },

  async remove(publicId: string, resourceType: ResourceType) {
    try {
      await sdk().uploader.destroy(publicId, {resource_type: resourceType, type: TYPE, invalidate: true});
    } catch {
      // best effort: a leftover file only costs storage
    }
  },

  signedUrl({publicId, resourceType, format}: {publicId: string; resourceType: ResourceType; format: string}) {
    return sdk().utils.private_download_url(publicId, format, {resource_type: resourceType, type: TYPE, expires_at: Math.round(Date.now() / 1000) + 300});
  }
};
