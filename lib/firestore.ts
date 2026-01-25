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
  getDocFromCache,
  enableNetwork,
  disableNetwork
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
      if (attempt > 0) {
        console.log(`Retry attempt ${attempt} for creating document ${documentId}`);
        await new Promise(resolve => setTimeout(resolve, 1000 * attempt));
      }
      
      await setDoc(docRef, data);
      console.log(`Document ${documentId} created successfully`);
      return;
    } catch (error: any) {
      console.log(`Error creating document (attempt ${attempt + 1}/${retries}):`, error.code || error.message);
      
      if (error.code === 'unavailable' || error.message?.includes('offline') || error.code === 'failed-precondition') {
        // Force network reset on connectivity errors
        try {
           console.log('Attempting to reset Firestore network connection (create)...');
           await disableNetwork(db);
           await new Promise(resolve => setTimeout(resolve, 500));
           await enableNetwork(db);
           console.log('Firestore network connection reset (create).');
        } catch (netError) {
           console.log('Error resetting network:', netError);
        }
      }

      if (attempt === retries - 1) {
        throw error;
      }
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
  
  try {
    const cachedSnap = await getDocFromCache(docRef);
    if (cachedSnap.exists()) {
      console.log(`Retrieved document ${documentId} from cache immediately`);
      return { id: cachedSnap.id, ...cachedSnap.data() } as unknown as T;
    }
  } catch (err) {
    console.log(`No cached version available for ${documentId}:`, err);
  }
  
  for (let attempt = 0; attempt < retries; attempt++) {
    try {
      if (attempt > 0) {
        console.log(`Retry attempt ${attempt} for document ${documentId}`);
        // Backoff with jitter to prevent thundering herd
        const delay = Math.min(1000 * Math.pow(2, attempt) + Math.random() * 500, 5000);
        await new Promise(resolve => setTimeout(resolve, delay));
      }
      
      const docSnap = await getDoc(docRef);
      if (docSnap.exists()) {
        console.log(`Document ${documentId} retrieved successfully from server`);
        return { id: docSnap.id, ...docSnap.data() } as unknown as T;
      }
      console.log(`Document ${documentId} does not exist`);
      return null;
    } catch (error: any) {
      console.log(`Error getting document (attempt ${attempt + 1}/${retries}):`, error.code || error.message);
      
      if (error.code === 'unavailable' || error.message?.includes('offline') || error.code === 'failed-precondition') {
        // Force network reset on connectivity errors
        try {
           console.log('Attempting to reset Firestore network connection...');
           await disableNetwork(db);
           await new Promise(resolve => setTimeout(resolve, 500)); // Short pause
           await enableNetwork(db);
           console.log('Firestore network connection reset.');
        } catch (netError) {
           console.log('Error resetting network:', netError);
        }

        if (attempt < retries - 1) {
          continue;
        }
        
        try {
          const cachedSnap = await getDocFromCache(docRef);
          if (cachedSnap.exists()) {
            console.log('Retrieved document from cache after offline errors');
            return { id: cachedSnap.id, ...cachedSnap.data() } as unknown as T;
          }
        } catch (cacheError) {
          console.log('Cache also unavailable:', cacheError);
        }
      }
      
      if (attempt === retries - 1) {
        throw error;
      }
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
      if (attempt > 0) {
        console.log(`Retry attempt ${attempt} for query on ${collectionName}`);
        const delay = Math.min(1000 * Math.pow(2, attempt) + Math.random() * 500, 5000);
        await new Promise(resolve => setTimeout(resolve, delay));
      }
      
      const querySnapshot = await getDocs(q);
      
      return querySnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as unknown as T[];
    } catch (error: any) {
      console.log(`Error querying documents (attempt ${attempt + 1}/${retries}):`, error.code || error.message);
      
      if (error.code === 'unavailable' || error.message?.includes('offline') || error.code === 'failed-precondition') {
        try {
           console.log('Attempting to reset Firestore network connection (query)...');
           await disableNetwork(db);
           await new Promise(resolve => setTimeout(resolve, 500));
           await enableNetwork(db);
           console.log('Firestore network connection reset (query).');
        } catch (netError) {
           console.log('Error resetting network:', netError);
        }
      }
      
      if (attempt === retries - 1) {
        throw error;
      }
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
      if (attempt > 0) {
        console.log(`Retry attempt ${attempt} for getAll on ${collectionName}`);
        const delay = Math.min(1000 * Math.pow(2, attempt) + Math.random() * 500, 5000);
        await new Promise(resolve => setTimeout(resolve, delay));
      }
      
      const querySnapshot = await getDocs(collectionRef);
      
      return querySnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as unknown as T[];
    } catch (error: any) {
      console.log(`Error getting all documents (attempt ${attempt + 1}/${retries}):`, error.code || error.message);
      
      if (error.code === 'unavailable' || error.message?.includes('offline') || error.code === 'failed-precondition') {
        try {
           console.log('Attempting to reset Firestore network connection (getAll)...');
           await disableNetwork(db);
           await new Promise(resolve => setTimeout(resolve, 500));
           await enableNetwork(db);
           console.log('Firestore network connection reset (getAll).');
        } catch (netError) {
           console.log('Error resetting network:', netError);
        }
      }
      
      if (attempt === retries - 1) {
        throw error;
      }
    }
  }
  return [];
}

export { where, orderBy, limit };
