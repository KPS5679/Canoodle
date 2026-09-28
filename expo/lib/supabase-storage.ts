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

/**
 * Deletes every file this user has uploaded (profile photo, pin and post
 * images) from the media bucket. Called on account deletion, before
 * delete_own_account() - storage files can't be removed from SQL, and once
 * the auth user is gone the owner-only delete policy no longer matches.
 */
export async function deleteOwnMedia(userId: string): Promise<void> {
  const folders: ('pins' | 'posts' | 'avatars')[] = ['pins', 'posts', 'avatars'];
  for (const folder of folders) {
    const prefix = `${userId}/${folder}`;
    // Removing a page shifts the next files to the front, so keep listing
    // from the start until the folder is empty.
    for (;;) {
      const { data, error } = await supabase.storage.from(BUCKET).list(prefix, { limit: 100 });
      if (error) throw error;
      if (!data || data.length === 0) break;
      const { data: removed, error: removeError } = await supabase.storage
        .from(BUCKET)
        .remove(data.map((file) => `${prefix}/${file.name}`));
      if (removeError) throw removeError;
      // A delete the storage policy refuses comes back as an empty list,
      // not an error - stop rather than list the same files forever.
      if (!removed || removed.length === 0) {
        throw new Error(`Could not delete files in ${prefix}`);
      }
    }
  }
}

/**
 * Removes one previously uploaded image, given the public URL that
 * uploadImageIfLocal() returned. Does nothing for anything else (a null,
 * a local file, or a URL outside the media bucket).
 */
export async function deleteUploadedImage(url: string | null | undefined): Promise<void> {
  if (!url) return;
  const marker = `/object/public/${BUCKET}/`;
  const index = url.indexOf(marker);
  if (index === -1) return;
  const path = decodeURIComponent(url.slice(index + marker.length).split('?')[0]);
  const { error } = await supabase.storage.from(BUCKET).remove([path]);
  if (error) throw error;
}
