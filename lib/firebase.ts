import { initializeApp, getApps, getApp, FirebaseApp } from 'firebase/app';
import { getAuth, Auth, initializeAuth } from 'firebase/auth';
import * as FirebaseAuth from 'firebase/auth';
import { getStorage, FirebaseStorage } from 'firebase/storage';
import { getFirestore, Firestore, initializeFirestore, persistentLocalCache, persistentMultipleTabManager } from 'firebase/firestore';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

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
    
    // Initialize Auth with persistence for Native
    if (Platform.OS === 'web') {
      auth = getAuth(app);
    } else {
      try {
        // @ts-ignore: getReactNativePersistence is not in the web types but available in RN
        // eslint-disable-next-line import/namespace
        const persistence = (FirebaseAuth as any).getReactNativePersistence?.(AsyncStorage);
        
        if (persistence) {
          auth = initializeAuth(app, {
            persistence
          });
        } else {
          auth = getAuth(app);
        }
      } catch (e) {
        console.log('Auth already initialized or failed, falling back to getAuth', e);
        auth = getAuth(app);
      }
    }
    
    storage = getStorage(app);
    
    // Initialize Firestore with settings
    try {
      if (Platform.OS === 'web') {
        firestore = initializeFirestore(app, {
          localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() })
        });
        console.log('Firestore initialized (web)');
      } else {
        // Native initialization with LongPolling and Persistence
        firestore = initializeFirestore(app, {
          experimentalForceLongPolling: true,
          experimentalAutoDetectLongPolling: false, // Ensure auto-detect is disabled
          localCache: persistentLocalCache(),
        });
        console.log(`Firestore initialized for ${Platform.OS} with LongPolling & Persistence`);
      }
    } catch (e) {
      console.error('Error initializing Firestore settings:', e);
      // Fallback to default
      firestore = getFirestore(app);
    }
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
