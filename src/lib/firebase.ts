'use client';

import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import { getFirestore, type Firestore } from 'firebase/firestore';
import { getAuth, type Auth } from 'firebase/auth'; 
import { getStorage, type FirebaseStorage } from 'firebase/storage';

// ====================================================================
// ====================>  الخطوة الحاسمة لحل المشكلة  <====================
//
// المشكلة الحالية هي أن التطبيق لا يستطيع الاتصال بقاعدة بياناتك.
// لحل هذه المشكلة، يرجى اتباع الخطوات التالية بدقة:
//
// 1. اذهب إلى لوحة تحكم مشروعك في Firebase (console.firebase.google.com).
// 2. اختر المشروع الصحيح الذي تريد ربط التطبيق به.
// 3. اضغط على أيقونة الإعدادات (الترس ⚙️) > Project settings.
// 4. في تبويب "General"، انزل إلى قسم "Your apps".
// 5. اضغط على أيقونة </> لتطبيق الويب الخاص بك.
// 6. اختر "Config" وانسخ الكائن بالكامل.
// 7. استبدل الكائن أدناه بالكائن الذي نسخته.
//
// ====================================================================

// <<< الصق إعدادات Firebase الصحيحة هنا، استبدل هذا الكائن بالكامل >>>
const firebaseConfig = {
  apiKey: "YOUR_API_KEY_HERE",
  authDomain: "YOUR_AUTH_DOMAIN_HERE",
  projectId: "YOUR_PROJECT_ID_HERE",
  storageBucket: "YOUR_STORAGE_BUCKET_HERE",
  messagingSenderId: "YOUR_MESSAGING_SENDER_ID_HERE",
  appId: "YOUR_APP_ID_HERE"
};
// =====================================================================


let app: FirebaseApp;
let db: Firestore;
let auth: Auth; 
let storage: FirebaseStorage;

// التأكد من عدم تهيئة التطبيق أكثر من مرة
if (getApps().length === 0) {
  try {
    app = initializeApp(firebaseConfig);
    db = getFirestore(app);
    auth = getAuth(app); 
    storage = getStorage(app);
  } catch (error) {
    console.error("Firebase initialization failed:", error);
    // You might want to display a user-friendly error message on the screen
    // This is a critical error, so the app won't work without a valid config.
  }
} else {
  app = getApps()[0];
  db = getFirestore(app);
  auth = getAuth(app); 
  storage = getStorage(app);
}


export { db, app, auth, storage };
