'use client';

import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import { getFirestore, type Firestore } from 'firebase/firestore';
import { getAuth, type Auth } from 'firebase/auth'; 
import { getStorage, type FirebaseStorage } from 'firebase/storage';

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyBKwFBACwKqzO6lWPj85lKb2_dA_k-ykFA",
  authDomain: "dashbord-c2517.firebaseapp.com",
  projectId: "dashbord-c2517",
  storageBucket: "dashbord-c2517.appspot.com",
  messagingSenderId: "317025943537",
  appId: "1:317025943537:web:95992361ecc7e4b31d8e50",
  measurementId: "G-QERES0EH2E"
};


let app: FirebaseApp;
let db: Firestore;
let auth: Auth; 
let storage: FirebaseStorage;

// التأكد من عدم تهيئة التطبيق أكثر من مرة
if (getApps().length === 0) {
  try {
    app = initializeApp(firebaseConfig);
    
  } catch (error) {
    console.error("Firebase initialization failed:", error);
    // You might want to display a user-friendly error message on the screen
    // This is a critical error, so the app won't work without a valid config.
  }
} else {
  app = getApps()[0];
}

db = getFirestore(app!);
auth = getAuth(app!); 
storage = getStorage(app!);


export { db, app, auth, storage };
