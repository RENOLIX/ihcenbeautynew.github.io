import { initializeApp } from 'firebase/app';
import { browserLocalPersistence, getAuth } from 'firebase/auth';
import { initializeFirestore, memoryLocalCache } from 'firebase/firestore';
import { firebaseConfig } from '../firebase-config.js';

// Connexion Firebase propre à l'admin, séparée de celle de la boutique : une cliente connectée
// dans un autre onglet ne change rien ici, et inversement.
export const adminApp = initializeApp(firebaseConfig, 'ihcen-admin');
export const adminAuth = getAuth(adminApp);
export const adminDb = initializeFirestore(adminApp, { localCache: memoryLocalCache() });

adminAuth.languageCode = 'fr';
adminAuth.setPersistence(browserLocalPersistence).catch(() => {});
