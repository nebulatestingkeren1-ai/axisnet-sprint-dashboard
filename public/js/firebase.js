import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  sendPasswordResetEmail,
  signOut
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import {
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getDocsFromServer,
  setDoc,
  updateDoc,
  deleteDoc,
  writeBatch,
  onSnapshot,
  query,
  orderBy,
  limit
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';

export const MANUAL_FIREBASE_CONFIG = {
  apiKey: "AIzaSyBmOqAnBS05VHx1NslW_C4o6M8jtG7Y3vM",
  authDomain: "axisnet-sprint-dashboard.firebaseapp.com",
  projectId: "axisnet-sprint-dashboard",
  storageBucket: "axisnet-sprint-dashboard.firebasestorage.app",
  messagingSenderId: "848742425254",
  appId: "1:848742425254:web:aee647833bf9d510a5ca67",
  measurementId: "G-X85M72MPXN"
};

export const APP_NAMESPACE = 'axisnet-dashboard';

export let app = null;
export let auth = null;
export let db = null;

try {
  app = initializeApp(MANUAL_FIREBASE_CONFIG);
  auth = getAuth(app);
  try {
    db = initializeFirestore(app, {
      localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() })
    });
  } catch (cacheErr) {
    db = getFirestore(app);
  }
} catch (initErr) {
  console.error('Firebase init error:', initErr);
}

export const colRef = (name) => collection(db, 'artifacts', APP_NAMESPACE, 'public', 'data', name);
export const docRef = (name, id) => doc(db, 'artifacts', APP_NAMESPACE, 'public', 'data', name, id);

export {
  GoogleAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  sendPasswordResetEmail,
  signOut,
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getDocsFromServer,
  setDoc,
  updateDoc,
  deleteDoc,
  writeBatch,
  onSnapshot,
  query,
  orderBy,
  limit
};
