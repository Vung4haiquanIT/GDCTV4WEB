import { initializeApp, getApps, getApp } from 'firebase/app';
import { getFirestore, initializeFirestore } from 'firebase/firestore';
import { getAuth } from 'firebase/auth';
import firebaseConfig from '../firebase-config.json';

export const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();

const databaseId = (firebaseConfig as { firestoreDatabaseId?: string }).firestoreDatabaseId;

export const db =
  getApps().length <= 1
    ? initializeFirestore(app, { ignoreUndefinedProperties: true }, databaseId || undefined)
    : databaseId
    ? getFirestore(app, databaseId)
    : getFirestore(app);

export const auth = getAuth(app);
export const FIREBASE_PROJECT_ID = firebaseConfig.projectId;
