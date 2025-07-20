
'use client';

import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import { getFirestore, type Firestore } from 'firebase/firestore';
import { getAuth, type Auth } from 'firebase/auth'; 
import { getStorage, type FirebaseStorage } from 'firebase/storage';

// ====================================================================
// !! إعدادات Firebase - خطوة مهمة !!
// ====================================================================
// 1. اذهب إلى لوحة تحكم مشروعك في Firebase.
// 2. اضغط على أيقونة الإعدادات (الترس ⚙️) ثم "Project settings".
// 3. في قسم "Your apps"، اضغط على تطبيق الويب الخاص بك (</>).
// 4. اختر "Config" وانسخ كائن firebaseConfig بالكامل.
// 5. الصق الكائن المنسوخ هنا، واستبدل هذا الكائن المؤقت.
// ====================================================================
const firebaseConfig = {
  apiKey: "AIzaSyBKwFBACwKqzO6lWPj85lKb2_dA_k-ykFA",
  authDomain: "dashbord-c2517.firebaseapp.com",
  projectId: "dashbord-c2517",
  storageBucket: "dashbord-c2517.appspot.com",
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
