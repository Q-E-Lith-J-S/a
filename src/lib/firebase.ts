'use client';

import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import { getFirestore, type Firestore } from 'firebase/firestore';
import { getAuth, type Auth } from 'firebase/auth'; 
import { getStorage, type FirebaseStorage } from 'firebase/storage';

// ====================================================================
// هام جداً: تأكد من أن هذه الإعدادات تطابق مشروع Firebase
// الذي يحتوي على بياناتك الحقيقية (المتاجر والمنتجات).
//
// كيفية الحصول على الإعدادات الصحيحة:
// 1. اذهب إلى لوحة تحكم مشروعك في Firebase (console.firebase.google.com).
// 2. اختر المشروع الذي يحتوي على بياناتك.
// 3. اضغط على أيقونة الإعدادات (الترس) > Project settings.
// 4. في تبويب "General"، انزل إلى "Your apps".
// 5. اضغط على أيقونة </> لتطبيق الويب الخاص بك.
// 6. اختر "Config" وانسخ الكائن بالكامل والصقه هنا.
// ====================================================================

// <<< الصق إعدادات Firebase الصحيحة هنا >>>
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
  app = initializeApp(firebaseConfig);
} else {
  app = getApps()[0];
}

db = getFirestore(app);
auth = getAuth(app); 
storage = getStorage(app);

export { db, app, auth, storage };
