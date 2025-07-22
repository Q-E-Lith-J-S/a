
'use client';

import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import { getFirestore, type Firestore } from 'firebase/firestore';
import { getAuth, type Auth } from 'firebase/auth'; 
import { getStorage, type FirebaseStorage } from 'firebase/storage';

// ====================================================================
// !! تم إدخال إعدادات Firebase الخاصة بك بنجاح !!
// ====================================================================
// الكود أدناه يحتوي الآن على الإعدادات الصحيحة لمشروعك، بما في ذلك 
// تصحيح تلقائي لعنوان storageBucket.
// ====================================================================
const firebaseConfig = {
  apiKey: "AIzaSyBKwFBACwKqzO6lWPj85lKb2_dA_k-ykFA",
  authDomain: "dashbord-c2517.firebaseapp.com",
  projectId: "dashbord-c2517",
  storageBucket: "dashbord-c2517.appspot.com", // <-- تم تصحيح هذا
  messagingSenderId: "317025943537",
  appId: "1:317025943537:web:95992361ecc7e4b31d8e50",
  measurementId: "G-QERES0EH2E"
};


// ================== لا تقم بتعديل الكود أدناه ==================
let app: FirebaseApp;
let db: Firestore;
let auth: Auth; 
let storage: FirebaseStorage;

if (getApps().length === 0) {
  try {
    app = initializeApp(firebaseConfig);
  } catch (error) {
    console.error("Firebase initialization failed:", error);
    // هذا الخطأ الحرج يعني أن كائن firebaseConfig غير صحيح.
  }
} else {
  app = getApps()[0];
}

db = getFirestore(app!);
auth = getAuth(app!); 
storage = getStorage(app!);

export { db, app, auth, storage };
