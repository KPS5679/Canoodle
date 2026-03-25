import {
  doc,
  setDoc,
  getDoc,
  getDocs,
  collection,
  query,
  orderBy,
  limit,
  updateDoc,
} from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type { User } from '@/types';

const USERS_COLLECTION = 'users';

export async function saveUserProfile(user: User): Promise<void> {
  console.log('Firestore: Saving user profile for UID:', user.id);
  const userRef = doc(db, USERS_COLLECTION, user.id);
  await setDoc(userRef, {
    username: user.username,
    email: user.email,
    bio: user.bio,
    profileImage: user.profileImage,
    shagsCount: user.shagsCount,
    singlePlayerCount: user.singlePlayerCount,
    starRatings: user.starRatings,
    isPrivate: user.isPrivate,
    lastUpdated: new Date().toISOString(),
  }, { merge: true });
  console.log('Firestore: User profile saved successfully for UID:', user.id);
}

export async function getUserProfile(uid: string): Promise<User | null> {
  console.log('Firestore: Fetching user profile for UID:', uid);
  const userRef = doc(db, USERS_COLLECTION, uid);
  const snapshot = await getDoc(userRef);
  if (!snapshot.exists()) {
    console.log('Firestore: No profile found for UID:', uid);
    return null;
  }
  const data = snapshot.data();
  console.log('Firestore: Found profile for UID:', uid, 'username:', data.username);
  return {
    id: uid,
    username: data.username ?? '',
    email: data.email ?? '',
    bio: data.bio ?? '',
    profileImage: data.profileImage ?? null,
    shagsCount: data.shagsCount ?? 0,
    singlePlayerCount: data.singlePlayerCount ?? 0,
    starRatings: data.starRatings ?? { one: 0, two: 0, three: 0, four: 0, five: 0 },
    isPrivate: data.isPrivate ?? false,
  };
}

export async function updateUserProfile(uid: string, updates: Partial<User>): Promise<void> {
  console.log('Firestore: Updating user profile for UID:', uid, updates);
  const userRef = doc(db, USERS_COLLECTION, uid);
  const updateData: Record<string, unknown> = { ...updates, lastUpdated: new Date().toISOString() };
  delete updateData.id;
  await updateDoc(userRef, updateData);
  console.log('Firestore: User profile updated for UID:', uid);
}

export async function searchUsers(
  queryStr: string,
  excludeIds: string[] = [],
): Promise<Pick<User, 'id' | 'username' | 'profileImage' | 'bio'>[]> {
  console.log('Firestore: Searching users with query:', queryStr);
  const q = queryStr.toLowerCase().trim();
  if (!q) return [];

  const usersRef = collection(db, USERS_COLLECTION);
  const snapshot = await getDocs(
    query(usersRef, orderBy('username'), limit(50))
  );

  const excludeSet = new Set(excludeIds);
  const results: Pick<User, 'id' | 'username' | 'profileImage' | 'bio'>[] = [];

  snapshot.forEach((docSnap) => {
    const data = docSnap.data();
    const uid = docSnap.id;
    if (excludeSet.has(uid)) return;

    const username = (data.username ?? '').toLowerCase();
    const email = (data.email ?? '').toLowerCase();
    if (username.includes(q) || email.includes(q)) {
      results.push({
        id: uid,
        username: data.username ?? '',
        profileImage: data.profileImage ?? null,
        bio: data.bio ?? '',
      });
    }
  });

  console.log('Firestore: Search returned', results.length, 'results');
  return results.slice(0, 20);
}
