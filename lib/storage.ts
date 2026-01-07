import { getFirebaseStorage } from './firebase';
import { 
  ref, 
  uploadBytes, 
  uploadBytesResumable, 
  getDownloadURL, 
  deleteObject,
  listAll,
  UploadResult
} from 'firebase/storage';

export interface UploadProgress {
  bytesTransferred: number;
  totalBytes: number;
  progress: number;
}

export async function uploadFile(
  path: string, 
  blob: Blob | Uint8Array | ArrayBuffer,
  onProgress?: (progress: UploadProgress) => void
): Promise<string> {
  const storage = getFirebaseStorage();
  const storageRef = ref(storage, path);

  if (onProgress) {
    const uploadTask = uploadBytesResumable(storageRef, blob);
    
    return new Promise((resolve, reject) => {
      uploadTask.on('state_changed',
        (snapshot) => {
          const progress = (snapshot.bytesTransferred / snapshot.totalBytes) * 100;
          onProgress({
            bytesTransferred: snapshot.bytesTransferred,
            totalBytes: snapshot.totalBytes,
            progress
          });
        },
        (error) => {
          console.error('Upload error:', error);
          reject(error);
        },
        async () => {
          try {
            const downloadURL = await getDownloadURL(uploadTask.snapshot.ref);
            resolve(downloadURL);
          } catch (error) {
            reject(error);
          }
        }
      );
    });
  } else {
    const result: UploadResult = await uploadBytes(storageRef, blob);
    const downloadURL = await getDownloadURL(result.ref);
    return downloadURL;
  }
}

export async function uploadImageFromUri(
  uri: string,
  path: string,
  onProgress?: (progress: UploadProgress) => void
): Promise<string> {
  try {
    const response = await fetch(uri);
    const blob = await response.blob();
    return await uploadFile(path, blob, onProgress);
  } catch (error) {
    console.error('Error uploading image from URI:', error);
    throw error;
  }
}

export async function deleteFile(path: string): Promise<void> {
  const storage = getFirebaseStorage();
  const storageRef = ref(storage, path);
  await deleteObject(storageRef);
}

export async function getFileUrl(path: string): Promise<string> {
  const storage = getFirebaseStorage();
  const storageRef = ref(storage, path);
  return await getDownloadURL(storageRef);
}

export async function listFiles(path: string): Promise<string[]> {
  const storage = getFirebaseStorage();
  const storageRef = ref(storage, path);
  const result = await listAll(storageRef);
  
  const urls = await Promise.all(
    result.items.map(item => getDownloadURL(item))
  );
  
  return urls;
}

export async function uploadProfileImage(
  userId: string, 
  imageUri: string,
  onProgress?: (progress: UploadProgress) => void
): Promise<string> {
  const timestamp = Date.now();
  const path = `profiles/${userId}/profile_${timestamp}.jpg`;
  return await uploadImageFromUri(imageUri, path, onProgress);
}

export async function uploadPostImage(
  userId: string,
  postId: string,
  imageUri: string,
  onProgress?: (progress: UploadProgress) => void
): Promise<string> {
  const timestamp = Date.now();
  const path = `posts/${userId}/${postId}_${timestamp}.jpg`;
  return await uploadImageFromUri(imageUri, path, onProgress);
}

export async function deleteProfileImage(userId: string, imageUrl: string): Promise<void> {
  const pathMatch = imageUrl.match(/profiles%2F[^?]+/);
  if (pathMatch) {
    const path = decodeURIComponent(pathMatch[0].replace(/%2F/g, '/'));
    await deleteFile(path);
  }
}

export async function deletePostImage(imageUrl: string): Promise<void> {
  const pathMatch = imageUrl.match(/posts%2F[^?]+/);
  if (pathMatch) {
    const path = decodeURIComponent(pathMatch[0].replace(/%2F/g, '/'));
    await deleteFile(path);
  }
}
