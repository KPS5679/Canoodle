import { getFirebaseFirestore } from './firebase';
import { 
  collection, 
  doc, 
  getDoc, 
  getDocs, 
  setDoc, 
  updateDoc, 
  deleteDoc,
  query,
  where,
  orderBy,
  limit,
  DocumentData,
  QueryConstraint,
  addDoc,
  getDocFromCache
} from 'firebase/firestore';

export async function createDocument<T extends DocumentData>(
  collectionName: string,
  documentId: string,
  data: T,
  retries = 3
): Promise<void> {
  const db = getFirebaseFirestore();
  const docRef = doc(db, collectionName, documentId);
  
  for (let attempt = 0; attempt < retries; attempt++) {
    try {
      await setDoc(docRef, data);
      console.log(`Document ${documentId} created successfully`);
      return;
    } catch (error: any) {
      console.log(`Error creating document (attempt ${attempt + 1}/${retries}):`, error.code || error.message);
      
      if (attempt === retries - 1) {
        throw error;
      }
      // Simple backoff
      await new Promise(resolve => setTimeout(resolve, 1000 * (attempt + 1)));
    }
  }
}

export async function createDocumentWithAutoId<T extends DocumentData>(
  collectionName: string,
  data: T
): Promise<string> {
  const db = getFirebaseFirestore();
  const collectionRef = collection(db, collectionName);
  const docRef = await addDoc(collectionRef, data);
  return docRef.id;
}

export async function getDocument<T extends DocumentData>(
  collectionName: string,
  documentId: string,
  retries = 3
): Promise<T | null> {
  const db = getFirebaseFirestore();
  const docRef = doc(db, collectionName, documentId);
  
  // 1. Try cache first (fastest and works offline)
  try {
    const cachedSnap = await getDocFromCache(docRef);
    if (cachedSnap.exists()) {
      console.log(`Retrieved document ${documentId} from cache`);
      return { id: cachedSnap.id, ...cachedSnap.data() } as unknown as T;
    }
  } catch {
    // Cache miss or error, proceed to network
    console.log(`Cache miss for ${documentId}, trying network...`);
  }
  
  // 2. Try network with retries
  for (let attempt = 0; attempt < retries; attempt++) {
    try {
      const docSnap = await getDoc(docRef);
      if (docSnap.exists()) {
        console.log(`Document ${documentId} retrieved from server`);
        return { id: docSnap.id, ...docSnap.data() } as unknown as T;
      }
      console.log(`Document ${documentId} does not exist`);
      return null;
    } catch (error: any) {
      console.log(`Error getting document (attempt ${attempt + 1}/${retries}):`, error.code || error.message);
      
      const isOffline = error.code === 'unavailable' || error.message?.includes('offline');
      
      if (isOffline && attempt === retries - 1) {
        // Last attempt failed due to offline. 
        // Try cache one last time (in case it was populated in parallel or something weird)
        try {
           const cachedSnap = await getDocFromCache(docRef);
           if (cachedSnap.exists()) {
             return { id: cachedSnap.id, ...cachedSnap.data() } as unknown as T;
           }
        } catch {}
        throw error;
      }
      
      if (attempt === retries - 1) {
        throw error;
      }
      
      // Backoff
      await new Promise(resolve => setTimeout(resolve, 1000 * (attempt + 1)));
    }
  }
  
  return null;
}

export async function updateDocument<T extends Partial<DocumentData>>(
  collectionName: string,
  documentId: string,
  data: T
): Promise<void> {
  const db = getFirebaseFirestore();
  const docRef = doc(db, collectionName, documentId);
  await updateDoc(docRef, data);
}

export async function deleteDocument(
  collectionName: string,
  documentId: string
): Promise<void> {
  const db = getFirebaseFirestore();
  const docRef = doc(db, collectionName, documentId);
  await deleteDoc(docRef);
}

export async function queryDocuments<T extends DocumentData>(
  collectionName: string,
  constraints: QueryConstraint[],
  retries = 3
): Promise<T[]> {
  const db = getFirebaseFirestore();
  const collectionRef = collection(db, collectionName);
  const q = query(collectionRef, ...constraints);
  
  for (let attempt = 0; attempt < retries; attempt++) {
    try {
      const querySnapshot = await getDocs(q);
      return querySnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as unknown as T[];
    } catch (error: any) {
      console.log(`Error querying documents (attempt ${attempt + 1}/${retries}):`, error.code || error.message);
      
      if (attempt === retries - 1) {
        throw error;
      }
      await new Promise(resolve => setTimeout(resolve, 1000 * (attempt + 1)));
    }
  }
  return [];
}

export async function getAllDocuments<T extends DocumentData>(
  collectionName: string,
  retries = 3
): Promise<T[]> {
  const db = getFirebaseFirestore();
  const collectionRef = collection(db, collectionName);
  
  for (let attempt = 0; attempt < retries; attempt++) {
    try {
      const querySnapshot = await getDocs(collectionRef);
      return querySnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as unknown as T[];
    } catch (error: any) {
      console.log(`Error getting all documents (attempt ${attempt + 1}/${retries}):`, error.code || error.message);
      
      if (attempt === retries - 1) {
        throw error;
      }
      await new Promise(resolve => setTimeout(resolve, 1000 * (attempt + 1)));
    }
  }
  return [];
}

export { where, orderBy, limit };
