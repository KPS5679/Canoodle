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
  data: T
): Promise<void> {
  const db = getFirebaseFirestore();
  const docRef = doc(db, collectionName, documentId);
  await setDoc(docRef, data);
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
  documentId: string
): Promise<T | null> {
  const db = getFirebaseFirestore();
  const docRef = doc(db, collectionName, documentId);
  
  try {
    const docSnap = await getDoc(docRef);
    if (docSnap.exists()) {
      return { id: docSnap.id, ...docSnap.data() } as unknown as T;
    }
    return null;
  } catch (error: any) {
    console.log('Error getting document from server, trying cache:', error.code);
    if (error.code === 'unavailable') {
      try {
        const cachedSnap = await getDocFromCache(docRef);
        if (cachedSnap.exists()) {
          console.log('Retrieved document from cache');
          return { id: cachedSnap.id, ...cachedSnap.data() } as unknown as T;
        }
      } catch (cacheError) {
        console.log('Cache also unavailable:', cacheError);
      }
    }
    throw error;
  }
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
  constraints: QueryConstraint[]
): Promise<T[]> {
  const db = getFirebaseFirestore();
  const collectionRef = collection(db, collectionName);
  const q = query(collectionRef, ...constraints);
  const querySnapshot = await getDocs(q);
  
  return querySnapshot.docs.map(doc => ({
    id: doc.id,
    ...doc.data()
  })) as unknown as T[];
}

export async function getAllDocuments<T extends DocumentData>(
  collectionName: string
): Promise<T[]> {
  const db = getFirebaseFirestore();
  const collectionRef = collection(db, collectionName);
  const querySnapshot = await getDocs(collectionRef);
  
  return querySnapshot.docs.map(doc => ({
    id: doc.id,
    ...doc.data()
  })) as unknown as T[];
}

export { where, orderBy, limit };
