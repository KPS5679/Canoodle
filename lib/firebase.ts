import { initializeApp, getApps, getApp, FirebaseApp } from 'firebase/app';
import { getAuth, Auth } from 'firebase/auth';
import { getStorage, FirebaseStorage } from 'firebase/storage';
import { getFirestore, Firestore, initializeFirestore, persistentLocalCache, persistentMultipleTabManager, enableNetwork } from 'firebase/firestore';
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
    console.log('Initializing Firebase app...');
    app = initializeApp(firebaseConfig);
    auth = getAuth(app);
    storage = getStorage(app);
    
    try {
      if (Platform.OS === 'web') {
        firestore = getFirestore(app);
        console.log('Firestore initialized (web)');
      } else {
        try {
          firestore = initializeFirestore(app, {
            localCache: persistentLocalCache({
              tabManager: persistentMultipleTabManager()
            }),
            experimentalForceLongPolling: false,
            experimentalAutoDetectLongPolling: true,
          });
          console.log('Firestore initialized with optimized persistence');
        } catch (persistError: any) {
          console.warn('Optimized persistence failed, using default:', persistError.message);
          firestore = getFirestore(app);
        }
      }
      
      setTimeout(() => {
        enableNetwork(firestore!).then(() => {
          console.log('Firestore network enabled');
        }).catch((err) => {
          console.warn('Failed to enable network:', err);
        });
      }, 500);
    } catch (error: any) {
      console.error('Firestore initialization error:', error.message);
      firestore = getFirestore(app);
    }
    
    console.log('Firebase initialized successfully');
  } else {
    app = getApp();
    auth = getAuth(app);
    storage = getStorage(app);
    firestore = getFirestore(app);
    console.log('Using existing Firebase instance');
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
