import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  sendEmailVerification,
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
// Optional: paste reCAPTCHA v3 site key from Firebase Console -> App Check to enable App Check enforcement.
export const APP_CHECK_RECAPTCHA_SITE_KEY = '';

export let app = null;
export let auth = null;
export let db = null;
export let appCheck = null;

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
  if (app && APP_CHECK_RECAPTCHA_SITE_KEY) {
    import('https://www.gstatic.com/firebasejs/10.12.2/firebase-app-check.js')
      .then(({ initializeAppCheck, ReCaptchaV3Provider }) => {
        appCheck = initializeAppCheck(app, {
          provider: new ReCaptchaV3Provider(APP_CHECK_RECAPTCHA_SITE_KEY),
          isTokenAutoRefreshEnabled: true
        });
      })
      .catch((appCheckErr) => {
        console.warn('Firebase App Check init skipped:', appCheckErr);
      });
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
  sendEmailVerification,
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
