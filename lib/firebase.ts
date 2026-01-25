import { initializeApp, getApps, getApp, FirebaseApp } from 'firebase/app';
import { getAuth, Auth } from 'firebase/auth';
import { getStorage, FirebaseStorage } from 'firebase/storage';
import { getFirestore, Firestore, initializeFirestore, CACHE_SIZE_UNLIMITED, persistentLocalCache, persistentMultipleTabManager } from 'firebase/firestore';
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
    
    if (Platform.OS === 'web') {
      firestore = initializeFirestore(app, {
        localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() })
      });
      console.log('Firestore initialized (web)');
    } else {
      const firestoreSettings: any = {
        cacheSizeBytes: CACHE_SIZE_UNLIMITED,
      };

      // Force long polling on both Android and iOS to fix persistent connection issues
      // This helps with "client is offline" errors in Expo Go and restricted networks
      if (Platform.OS !== 'web') {
        firestoreSettings.experimentalForceLongPolling = true;
        // Increase timeout for initial connection
        firestoreSettings.experimentalAutoDetectLongPolling = false; 
      }

      firestore = initializeFirestore(app, firestoreSettings);
      console.log(`Firestore initialized for ${Platform.OS}`);
    }
    
    // enableNetwork is automatically handled by Firestore. 
    // Explicitly calling it can cause issues on some devices/networks.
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
