import { initializeApp, getApps, getApp, FirebaseApp } from 'firebase/app';
import { getAuth, Auth } from 'firebase/auth';
import { getStorage, FirebaseStorage } from 'firebase/storage';
import { getFirestore, Firestore, enableMultiTabIndexedDbPersistence } from 'firebase/firestore';
import { Platform } from 'react-native';

const firebaseConfig = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
};

let app: FirebaseApp | undefined;
let auth: Auth | undefined;
let storage: FirebaseStorage | undefined;
let firestore: Firestore | undefined;

export function initializeFirebase() {
  if (getApps().length === 0) {
    app = initializeApp(firebaseConfig);
    auth = getAuth(app);
    storage = getStorage(app);
    firestore = getFirestore(app);
    
    if (Platform.OS === 'web') {
      enableMultiTabIndexedDbPersistence(firestore).catch((err) => {
        if (err.code === 'failed-precondition') {
          console.warn('Firestore persistence: Multiple tabs open');
        } else if (err.code === 'unimplemented') {
          console.warn('Firestore persistence: Not available in this browser');
        } else {
          console.warn('Firestore persistence error:', err);
        }
      });
    }
    
    console.log('Firebase initialized successfully');
  } else {
    app = getApp();
    auth = getAuth(app);
    storage = getStorage(app);
    firestore = getFirestore(app);
  }
  
  return { app, auth, storage, firestore };
}

export function getFirebaseAuth() {
  if (!auth) {
    initializeFirebase();
  }
  return auth!;
}

export function getFirebaseStorage() {
  if (!storage) {
    initializeFirebase();
  }
  return storage!;
}

export function getFirebaseFirestore() {
  if (!firestore) {
    initializeFirebase();
  }
  return firestore!;
}
