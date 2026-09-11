import { supabase } from '@/lib/supabase';

const BUCKET = 'media';

function isRemoteUrl(uri: string): boolean {
  return uri.startsWith('http://') || uri.startsWith('https://');
}

function guessContentType(uri: string): string {
  const ext = uri.split('.').pop()?.split('?')[0]?.toLowerCase();
  switch (ext) {
    case 'png':
      return 'image/png';
    case 'webp':
      return 'image/webp';
    case 'heic':
    case 'heif':
      return 'image/heic';
    case 'gif':
      return 'image/gif';
    default:
      return 'image/jpeg';
  }
}

/**
 * Uploads a local image (a file:// / ph:// / content:// URI from
 * expo-image-picker or the camera) to Supabase Storage and returns a public
 * URL that any user/device can load.
 *
 * If `uri` is already an http(s) URL (i.e. it was uploaded before), it's
 * returned unchanged so this is safe to call every time a pin/post/profile
 * is saved, not just on first upload.
 */
export async function uploadImageIfLocal(
  uri: string | null | undefined,
  folder: 'pins' | 'posts' | 'avatars',
  userId: string,
): Promise<string | null> {
  if (!uri) return null;
  if (isRemoteUrl(uri)) return uri;

  console.log('Supabase Storage: uploading', folder, 'image for user', userId);

  const response = await fetch(uri);
  const arrayBuffer = await response.arrayBuffer();
  const contentType = guessContentType(uri);
  const ext = contentType.split('/')[1];
  const path = `${userId}/${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;

  const { error } = await supabase.storage.from(BUCKET).upload(path, arrayBuffer, {
    contentType,
    upsert: false,
  });

  if (error) {
    console.error('Supabase Storage: upload failed:', error.message);
    throw error;
  }

  const { data } = supabase.storage.from(BUCKET).getPublicUrl(path);
  console.log('Supabase Storage: uploaded to', data.publicUrl);
  return data.publicUrl;
}
