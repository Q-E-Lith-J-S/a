
import firebase_admin
from firebase_admin import credentials, firestore
import json
import os

# ================================ إعدادات السكربت والتحقق من Firebase =================================
#
#  !!! هام جدًا: قبل تشغيل أي شيء، تأكد من تفعيل الخدمات المطلوبة وتحديث قواعد الأمان !!!
#
#  الخطوة 1: تفعيل المصادقة (Authentication)
#    - اذهب إلى لوحة تحكم Firebase لمشروعك.
#    - من القائمة الجانبية، اختر "Authentication".
#    - اضغط على زر "Get started".
#    - من قائمة "Sign-in method"، اختر "Email/Password" وقم بتفعيلها (Enable).
#
#  الخطوة 2: إنشاء قاعدة بيانات Firestore
#    - من القائمة الجانبية في لوحة تحكم Firebase، اختر "Firestore Database".
#    - اضغط على زر "Create database".
#    - اختر البدء في **وضع الإنتاج (Production mode)**.
#    - اختر الموقع الجغرافي لقاعدة البيانات (عادةً ما يكون أقرب إليك، eg. europe-west).
#    - اضغط على "Enable".
#
#  الخطوة 3: (الحل الحاسم لمشكلة الصلاحيات) تحديث قواعد الأمان في Firestore
#    - في لوحة تحكم Firestore، اذهب إلى تبويب "Rules".
#    - سترى محرر نصوص يحتوي على القواعد الحالية. **احذف كل النص الموجود بداخله**.
#    - انسخ **كامل المحتوى** من ملف `firestore.rules` الموجود في المشروع.
#      (يمكنك العثور على هذا الملف في القائمة اليسرى هنا في المحرر: `firestore.rules`)
#    - الصق المحتوى الذي نسخته في محرر القواعد في صفحة Firebase.
#    - اضغط على زر "Publish" لحفظ القواعد الجديدة.
#    - بعد هذه الخطوة، يجب أن تختفي مشكلة "Missing or insufficient permissions".
#
#  الخطوة 4: تحميل مفتاح حساب الخدمة (فقط إذا كنت تريد تشغيل هذا السكربت)
#    - اذهب إلى "Project settings" (رمز الترس) -> تبويب "Service accounts".
#    - اضغط على "Generate new private key" وحمّل الملف.
#
#  الخطوة 5: وضع المفتاح في المشروع
#    - أعد تسمية الملف الذي حملته إلى "serviceAccountKey.json".
#    - ضعه في نفس المجلد الذي يوجد فيه هذا السكربت.
#
#  الخطوة 6: تثبيت المكتبة المطلوبة (فقط إذا كنت تريد تشغيل هذا السكربت)
#    - افتح الطرفية (Terminal) في هذا المجلد وقم بتشغيل الأمر:
#      pip install firebase-admin
#
#  الخطوة 7: أدخل رمز الانضمام لمتجرك (فقط إذا أردت تشغيل السكربت)
#    - أدخل رمز الانضمام للمتجر الذي تريد نقل البيانات إليه في المتغير أدناه.
#
TARGET_STORE_JOIN_CODE = '5Y67SK'
#
#  الخطوة 8: تشغيل السكربت (فقط إذا أردت نقل البيانات)
#    - بعد إكمال الخطوات السابقة، قم بتشغيل السكربت من الطرفية بالأمر:
#      python migration_script.py
#
# =================================================================================

SERVICE_ACCOUNT_KEY_PATH = 'serviceAccountKey.json'

# بيانات المنتجات كما تم توفيرها
products_data = [
    {'id': 1, 'name': 'بلانك', 'size': '1/1', 'note': '20 سم', 'quantity': 16, 'buy_price': 10000.0, 'client_price': 15000.0, 'customer_price': 18000.0},
    {'id': 2, 'name': 'بلانك', 'size': '1/1', 'note': '15 سم', 'quantity': 34, 'buy_price': 5000.0, 'client_price': 8000.0, 'customer_price': 12500.0},
    {'id': 3, 'name': 'بلانك', 'size': '1/1', 'note': '6.5 سم', 'quantity': 19, 'buy_price': 3500.0, 'client_price': 6000.0, 'customer_price': 8000.0},
    {'id': 4, 'name': 'بلانك', 'size': '1/1', 'note': '10 سم', 'quantity': 21, 'buy_price': 4800.0, 'client_price': 7500.0, 'customer_price': 10000.0},
    {'id': 5, 'name': 'بلانك', 'size': '1/1', 'note': '2.5 سم (شطح)', 'quantity': 32, 'buy_price': 2800.0, 'client_price': 5000.0, 'customer_price': 6000.0},
    {'id': 6, 'name': 'بلانك', 'size': '1/2', 'note': '15 سم (أبو النص)', 'quantity': 2, 'buy_price': 3800.0, 'client_price': 6500.0, 'customer_price': 9000.0},
    {'id': 7, 'name': 'بلانك', 'size': '1/2', 'note': '10 سم (أبو النص)', 'quantity': 26, 'buy_price': 3300.0, 'client_price': 5500.0, 'customer_price': 7500.0},
    {'id': 8, 'name': 'بلانك', 'size': '1/2', 'note': '5 أو 6.5 سم (أبو النص)', 'quantity': 55, 'buy_price': 2500.0, 'client_price': 4500.0, 'customer_price': 6000.0},
    {'id': 9, 'name': 'بلانك', 'size': '1/3', 'note': '15 سم (أبو الثلث)', 'quantity': 35, 'buy_price': 3200.0, 'client_price': 6000.0, 'customer_price': 8000.0},
    {'id': 10, 'name': 'بلانك', 'size': '1/3', 'note': '10 سم (أبو الثلث)', 'quantity': 24, 'buy_price': 2400.0, 'client_price': 4500.0, 'customer_price': 7000.0},
    {'id': 11, 'name': 'بلانك', 'size': '1/3', 'note': '6.5 سم (أبو الثلث)', 'quantity': 65, 'buy_price': 1900.0, 'client_price': 3500.0, 'customer_price': 5000.0},
    {'id': 12, 'name': 'بلانك', 'size': '1/4', 'note': '15 سم (أبو الربع)', 'quantity': 88, 'buy_price': 2400.0, 'client_price': 4500.0, 'customer_price': 6000.0},
    {'id': 13, 'name': 'بلانك', 'size': '1/4', 'note': '10 سم (أبو الربع)', 'quantity': 87, 'buy_price': 1900.0, 'client_price': 3500.0, 'customer_price': 5000.0},
    {'id': 14, 'name': 'بلانك', 'size': '1/4', 'note': '6.5 سم (أبو الربع)', 'quantity': 78, 'buy_price': 1600.0, 'client_price': 3000.0, 'customer_price': 4000.0},
    {'id': 15, 'name': 'قبق بلانك', 'size': '1/1', 'note': None, 'quantity': 30, 'buy_price': 2250.0, 'client_price': 4000.0, 'customer_price': 5000.0},
    {'id': 16, 'name': 'قبق بلانك', 'size': '1/2', 'note': 'أبو النص', 'quantity': 21, 'buy_price': 1500.0, 'client_price': 3000.0, 'customer_price': 4000.0},
    {'id': 17, 'name': 'قبق بلانك', 'size': '1/3', 'note': 'أبو الثلث', 'quantity': 61, 'buy_price': 1250.0, 'client_price': 2500.0, 'customer_price': 3500.0},
    {'id': 18, 'name': 'قبق بلانك', 'size': '1/4', 'note': 'أبو الربع', 'quantity': 58, 'buy_price': 1000.0, 'client_price': 2000.0, 'customer_price': 3000.0},
    {'id': 19, 'name': 'مصفي بلانك', 'size': '1/1', 'note': '15 سم', 'quantity': 22, 'buy_price': 6000.0, 'client_price': 10000.0, 'customer_price': 15000.0},
    {'id': 20, 'name': 'مصفي بلانك', 'size': '1/1', 'note': '10 سم', 'quantity': 30, 'buy_price': 5500.0, 'client_price': 9000.0, 'customer_price': 12000.0},
    {'id': 21, 'name': 'مصفي بلانك', 'size': '1/1', 'note': '2.5 سم', 'quantity': 24, 'buy_price': 3800.0, 'client_price': 6500.0, 'customer_price': 9000.0},
    {'id': 22, 'name': 'مصفي بلانك', 'size': '1/2', 'note': '15 سم (أبو النص)', 'quantity': 48, 'buy_price': 4000.0, 'client_price': 7000.0, 'customer_price': 10000.0},
    {'id': 23, 'name': 'مصفي بلانك', 'size': '1/2', 'note': '10 سم (أبو النص)', 'quantity': 68, 'buy_price': 3500.0, 'client_price': 6000.0, 'customer_price': 8000.0},
    {'id': 24, 'name': 'مصفي بلانك', 'size': '1/2', 'note': '6.5 سم (أبو النص)', 'quantity': 53, 'buy_price': 3350.0, 'client_price': 6000.0, 'customer_price': 8000.0},
    {'id': 43, 'name': 'سكين كص منجل 16 إنج', 'size': '—', 'note': '—', 'quantity': 11, 'buy_price': 5500.0, 'client_price': 11000.0, 'customer_price': 15000.0},
    {'id': 44, 'name': 'سكين كص منجل 14 إنج', 'size': '—', 'note': '—', 'quantity': 11, 'buy_price': 5000.0, 'client_price': 10000.0, 'customer_price': 15000.0},
    {'id': 45, 'name': 'سكين كص أم التاج أصلي 16 إنج', 'size': '—', 'note': '—', 'quantity': 11, 'buy_price': 11250.0, 'client_price': 20000.0, 'customer_price': 25000.0},
    {'id': 46, 'name': 'سكين كص سويسري (أصلي)', 'size': '—', 'note': '—', 'quantity': 9, 'buy_price': 15000.0, 'client_price': 23000.0, 'customer_price': 35000.0},
    {'id': 47, 'name': 'سكين كص سويسري (عادي أم الطير)', 'size': '—', 'note': '—', 'quantity': 3, 'buy_price': 5000.0, 'client_price': 10000.0, 'customer_price': 15000.0},
    {'id': 48, 'name': 'سكين كص برازيلي (ترمنتينا)', 'size': '—', 'note': '—', 'quantity': 12, 'buy_price': 4000.0, 'client_price': 10000.0, 'customer_price': 15000.0},
    {'id': 49, 'name': 'سكين مطبخ برازيلي (ترمنتينا) 10 إنج', 'size': '—', 'note': '—', 'quantity': 10, 'buy_price': 6000.0, 'client_price': 8000.0, 'customer_price': 12000.0},
    {'id': 50, 'name': 'سكين مطبخ برازيلي (ترمنتينا) 8 إنج', 'size': '—', 'note': '—', 'quantity': 10, 'buy_price': 4500.0, 'client_price': 7000.0, 'customer_price': 10000.0},
    {'id': 51, 'name': 'سكين مطبخ برازيلي (ترمنتينا) 6 إنج', 'size': '—', 'note': '—', 'quantity': 10, 'buy_price': 3000.0, 'client_price': 6000.0, 'customer_price': 8000.0},
    {'id': 52, 'name': 'سكين مطبخ ألماني 5 إنج', 'size': '—', 'note': '—', 'quantity': 11, 'buy_price': 1750.0, 'client_price': 4000.0, 'customer_price': 5000.0},
    {'id': 53, 'name': 'سكين مطبخ ألماني 6 إنج', 'size': '—', 'note': '—', 'quantity': 12, 'buy_price': 2500.0, 'client_price': 5000.0, 'customer_price': 6000.0},
    {'id': 54, 'name': 'سكين مطبخ ألماني 7 إنج', 'size': '—', 'note': '—', 'quantity': 12, 'buy_price': 3000.0, 'client_price': 6000.0, 'customer_price': 7000.0},
    {'id': 56, 'name': 'سكين مطبخ ألماني 8 إنج', 'size': '—', 'note': '—', 'quantity': 11, 'buy_price': 3500.0, 'client_price': 7000.0, 'customer_price': 8000.0},
    {'id': 57, 'name': 'سكين مطبخ ألماني 10 إنج', 'size': '—', 'note': '—', 'quantity': 8, 'buy_price': 3750.0, 'client_price': 8000.0, 'customer_price': 10000.0},
    {'id': 78, 'name': 'سكين مطبخ ألماني 12 إنج', 'size': '—', 'note': '—', 'quantity': 7, 'buy_price': 5500.0, 'client_price': 10000.0, 'customer_price': 12000.0},
    {'id': 79, 'name': 'سكين گراب أم الجيب 4.5 إنج', 'size': '4.5 إنج', 'note': '—', 'quantity': 2, 'buy_price': 5250.0, 'client_price': 10000.0, 'customer_price': 12000.0},
    {'id': 80, 'name': 'سكين قصاب', 'size': None, 'note': None, 'quantity': 10, 'buy_price': 3000.0, 'client_price': 5000.0, 'customer_price': 8000.0},
    {'id': 81, 'name': 'سكين ملوخية', 'size': None, 'note': None, 'quantity': 9, 'buy_price': 4500.0, 'client_price': 8000.0, 'customer_price': 10000.0},
    {'id': 82, 'name': 'الطبر', 'size': None, 'note': None, 'quantity': 6, 'buy_price': 15000.0, 'client_price': 20000.0, 'customer_price': 25000.0},
    {'id': 83, 'name': 'فرچة سيليكون كبيرة – لون أبيض', 'size': None, 'note': None, 'quantity': 12, 'buy_price': 2750.0, 'client_price': 4000.0, 'customer_price': 6000.0},
    {'id': 84, 'name': 'فرچة سيليكون برتقالي (صمون)', 'size': None, 'note': None, 'quantity': 12, 'buy_price': 1500.0, 'client_price': 2250.0, 'customer_price': 3000.0},
    {'id': 85, 'name': 'فرچة سيليكون أصفر (معجنات)', 'size': None, 'note': None, 'quantity': 12, 'buy_price': 1500.0, 'client_price': 2250.0, 'customer_price': 3000.0},
    {'id': 86, 'name': 'جفجير أعوج طويل', 'size': None, 'note': None, 'quantity': 0, 'buy_price': 2500.0, 'client_price': 4000.0, 'customer_price': 6000.0}, # Quantity was '?'
    {'id': 87, 'name': 'جفجير يد خشب – 64 سم', 'size': None, 'note': None, 'quantity': 12, 'buy_price': 4000.0, 'client_price': 7000.0, 'customer_price': 10000.0},
    {'id': 88, 'name': 'جمجة ثقب أعوج', 'size': None, 'note': None, 'quantity': 12, 'buy_price': 2000.0, 'client_price': 3000.0, 'customer_price': 5000.0},
    {'id': 89, 'name': 'جمچة أعوج طويل', 'size': None, 'note': None, 'quantity': 12, 'buy_price': 2500.0, 'client_price': 4000.0, 'customer_price': 6000.0},
    {'id': 90, 'name': 'جمچة أعوج قديم', 'size': None, 'note': None, 'quantity': 12, 'buy_price': 3250.0, 'client_price': 5000.0, 'customer_price': 7000.0},
    {'id': 91, 'name': 'خاشوكة مقبلات كبيرة (ثقب أعوج أصلي)', 'size': None, 'note': None, 'quantity': 12, 'buy_price': 2000.0, 'client_price': 3500.0, 'customer_price': 5000.0},
    {'id': 92, 'name': 'خاشوكة مقبلات صغيرة (سياحي)', 'size': None, 'note': None, 'quantity': 36, 'buy_price': 750.0, 'client_price': 1250.0, 'customer_price': 2000.0},
    {'id': 93, 'name': 'ملعقة خشب أبيض طويل', 'size': None, 'note': None, 'quantity': 10, 'buy_price': 1250.0, 'client_price': 2000.0, 'customer_price': 3000.0},
    {'id': 94, 'name': 'مبرد يد أبيض (ترمنتينا) – صغير', 'size': None, 'note': None, 'quantity': 10, 'buy_price': 4500.0, 'client_price': 7500.0, 'customer_price': 10000.0},
    {'id': 95, 'name': 'مبرد يد أبيض (ترمنتينا) – كبير', 'size': None, 'note': None, 'quantity': 12, 'buy_price': 5000.0, 'client_price': 7500.0, 'customer_price': 10000.0},
    {'id': 96, 'name': 'مبرد يد أسود – كبير', 'size': None, 'note': None, 'quantity': 12, 'buy_price': 5000.0, 'client_price': 7500.0, 'customer_price': 10000.0},
    {'id': 97, 'name': 'قاطعة بيتزا كبيرة (ترمنتينا)', 'size': None, 'note': None, 'quantity': 10, 'buy_price': 3750.0, 'client_price': 5000.0, 'customer_price': 8000.0},
    {'id': 98, 'name': 'ملقط أسود مقرنص – كبير', 'size': None, 'note': None, 'quantity': 11, 'buy_price': 1000.0, 'client_price': 2000.0, 'customer_price': 3000.0},
    {'id': 99, 'name': 'ملقط أسود مقرنص – صغير', 'size': None, 'note': None, 'quantity': 11, 'buy_price': 750.0, 'client_price': 1500.0, 'customer_price': 2000.0},
    {'id': 100, 'name': 'ملقط أحمر مقرنص – كبير', 'size': None, 'note': None, 'quantity': 12, 'buy_price': 1000.0, 'client_price': 2000.0, 'customer_price': 3000.0},
    {'id': 101, 'name': 'ملقط أحمر مقرنص – صغير', 'size': None, 'note': None, 'quantity': 6, 'buy_price': 750.0, 'client_price': 1500.0, 'customer_price': 2000.0},
    {'id': 102, 'name': 'ملقط أحمر صغير مثقب', 'size': None, 'note': None, 'quantity': 3, 'buy_price': 750.0, 'client_price': 1500.0, 'customer_price': 2000.0},
    {'id': 103, 'name': 'ملقط شيف – شاهين', 'size': None, 'note': None, 'quantity': 9, 'buy_price': 2000.0, 'client_price': 4000.0, 'customer_price': 6000.0},
    {'id': 104, 'name': 'قطّاعة عجين بلاستك', 'size': None, 'note': None, 'quantity': 8, 'buy_price': 600.0, 'client_price': 1000.0, 'customer_price': 1500.0},
    {'id': 105, 'name': 'قشارة بطاطا يدوي', 'size': None, 'note': None, 'quantity': 11, 'buy_price': 1500.0, 'client_price': 2250.0, 'customer_price': 3000.0},
    {'id': 106, 'name': 'صينية ألمنيوم', 'size': '60×40', 'note': '5 سم', 'quantity': 13, 'buy_price': 6500.0, 'client_price': 9000.0, 'customer_price': 15000.0},
    {'id': 107, 'name': 'صينية ألمنيوم', 'size': '60×40', 'note': '3 سم', 'quantity': 15, 'buy_price': 6000.0, 'client_price': 9000.0, 'customer_price': 12000.0},
    {'id': 108, 'name': 'صينية ستيل', 'size': '60×40', 'note': '5 سم', 'quantity': 15, 'buy_price': 2700.0, 'client_price': 5000.0, 'customer_price': 10000.0},
    {'id': 109, 'name': 'صينية تقديم أصفر', 'size': None, 'note': None, 'quantity': 30, 'buy_price': 2033.0, 'client_price': 3000.0, 'customer_price': 5000.0},
    {'id': 110, 'name': 'صينية تقديم أزرق', 'size': None, 'note': None, 'quantity': 15, 'buy_price': 2200.0, 'client_price': 3000.0, 'customer_price': 5000.0},
    {'id': 111, 'name': 'صينية تقديم أحمر', 'size': None, 'note': None, 'quantity': 34, 'buy_price': 2200.0, 'client_price': 3000.0, 'customer_price': 5000.0},
    {'id': 112, 'name': 'صينية تقديم أسود', 'size': None, 'note': None, 'quantity': 0, 'buy_price': 2200.0, 'client_price': 3000.0, 'customer_price': 5000.0},
    {'id': 113, 'name': 'مصب حلويات (قمع مخروطي ستيل)', 'size': None, 'note': 'قابل للتفاوض حتى 15000 دينار', 'quantity': 9, 'buy_price': 10000.0, 'client_price': 15000.0, 'customer_price': 20000.0},
    {'id': 114, 'name': 'قاعدة بطل كچب (أحمر وأسود)', 'size': None, 'note': None, 'quantity': 5, 'buy_price': 13000.0, 'client_price': 15000.0, 'customer_price': 20000.0},
    {'id': 115, 'name': 'سلة فنكر صناعي – يد زرقاء – 20×28 سم', 'size': None, 'note': None, 'quantity': 11, 'buy_price': 10000.0, 'client_price': 15000.0, 'customer_price': 20000.0},
    {'id': 116, 'name': 'سلة فنكر صناعي – يد زرقاء – 33.5×16.5 سم', 'size': None, 'note': None, 'quantity': 18, 'buy_price': 10300.0, 'client_price': 15000.0, 'customer_price': 20000.0},
    {'id': 117, 'name': 'سلة فنكر عادي – يد سوداء – 19×24 سم', 'size': None, 'note': None, 'quantity': 30, 'buy_price': 5800.0, 'client_price': 8000.0, 'customer_price': 10000.0},
    {'id': 118, 'name': 'سلة فنكر 8 لتر – يد حمراء – 30×25 سم', 'size': None, 'note': None, 'quantity': 8, 'buy_price': 13500.0, 'client_price': 17000.0, 'customer_price': 25000.0},
    {'id': 119, 'name': 'سلة فنكر شبح – يد حمراء – 44.5×33.5 سم', 'size': None, 'note': None, 'quantity': 12, 'buy_price': 17600.0, 'client_price': 25000.0, 'customer_price': 35000.0},
    {'id': 120, 'name': 'سلة كنتاكي – طابق واحد', 'size': None, 'note': None, 'quantity': 11, 'buy_price': 29750.0, 'client_price': 55000.0, 'customer_price': 65000.0},
    {'id': 121, 'name': 'سلة كنتاكي – ثلاث طوابق', 'size': None, 'note': None, 'quantity': 4, 'buy_price': 51600.0, 'client_price': 75000.0, 'customer_price': 85000.0},
    {'id': 122, 'name': 'شفرة صاج صغير', 'size': None, 'note': None, 'quantity': 8, 'buy_price': 834.0, 'client_price': 2000.0, 'customer_price': 3000.0},
    {'id': 123, 'name': 'شفرة عقرب يدة ألوان', 'size': None, 'note': None, 'quantity': 11, 'buy_price': 1750.0, 'client_price': 3500.0, 'customer_price': 5000.0},
    {'id': 124, 'name': 'شفرة عقرب يدة خشب صغيرة', 'size': None, 'note': None, 'quantity': 9, 'buy_price': 1750.0, 'client_price': 3500.0, 'customer_price': 5000.0},
    {'id': 125, 'name': 'شفرة عقرب يدة خشب كبيرة', 'size': None, 'note': None, 'quantity': 8, 'buy_price': 3000.0, 'client_price': 6000.0, 'customer_price': 10000.0},
    {'id': 126, 'name': 'شفرة برازيلي ترمنتينا', 'size': None, 'note': None, 'quantity': 11, 'buy_price': 4500.0, 'client_price': 8000.0, 'customer_price': 10000.0},
    {'id': 127, 'name': 'شفرة ألماني (أم التاج) كبيرة', 'size': None, 'note': None, 'quantity': 5, 'buy_price': 3750.0, 'client_price': 7000.0, 'customer_price': 10000.0},
    {'id': 128, 'name': 'شفرة ألماني (أم التاج) صغيرة', 'size': None, 'note': None, 'quantity': 6, 'buy_price': 3750.0, 'client_price': 7000.0, 'customer_price': 10000.0},
    {'id': 129, 'name': 'قطاعة عجين ستيل برازيلي (ترمنتينا)', 'size': None, 'note': None, 'quantity': 8, 'buy_price': 2000.0, 'client_price': 4000.0, 'customer_price': 5000.0},
    {'id': 130, 'name': 'حجر ألماني زيتي', 'size': None, 'note': None, 'quantity': 16, 'buy_price': 5000.0, 'client_price': 8000.0, 'customer_price': 10000.0},
    {'id': 131, 'name': 'حجر ألماني مائي (منجل)', 'size': None, 'note': None, 'quantity': 8, 'buy_price': 1100.0, 'client_price': 3000.0, 'customer_price': 5000.0},
    {'id': 132, 'name': 'خلاط لبن كبير', 'size': None, 'note': None, 'quantity': 11, 'buy_price': 3000.0, 'client_price': 6000.0, 'customer_price': 10000.0},
    {'id': 133, 'name': 'خلاط لبن صغير', 'size': None, 'note': None, 'quantity': 11, 'buy_price': 1500.0, 'client_price': 3000.0, 'customer_price': 4000.0},
    {'id': 134, 'name': 'مصفي آذان وسط', 'size': None, 'note': None, 'quantity': 12, 'buy_price': 1750.0, 'client_price': 3500.0, 'customer_price': 4000.0},
    {'id': 135, 'name': 'مصفي آذان كبير', 'size': None, 'note': None, 'quantity': 12, 'buy_price': 3000.0, 'client_price': 6000.0, 'customer_price': 8000.0},
    {'id': 136, 'name': 'مصفي فلافل ناعم 20', 'size': None, 'note': None, 'quantity': 11, 'buy_price': 3000.0, 'client_price': 5000.0, 'customer_price': 6000.0},
    {'id': 137, 'name': 'مصفي فلافل ناعم 24', 'size': None, 'note': None, 'quantity': 5, 'buy_price': 3500.0, 'client_price': 7000.0, 'customer_price': 8000.0},
    {'id': 138, 'name': 'مصفي غطس 26', 'size': None, 'note': None, 'quantity': 6, 'buy_price': 8000.0, 'client_price': 12000.0, 'customer_price': 15000.0},
    {'id': 139, 'name': 'مصفي غطس 28', 'size': None, 'note': None, 'quantity': 5, 'buy_price': 8500.0, 'client_price': 12000.0, 'customer_price': 15000.0},
    {'id': 143, 'name': 'مصفي فلافل خشن 22', 'size': None, 'note': None, 'quantity': 12, 'buy_price': 2250.0, 'client_price': 4000.0, 'customer_price': 5000.0},
    {'id': 148, 'name': 'مصفي فلافل خشن 24', 'size': None, 'note': None, 'quantity': 12, 'buy_price': 2500.0, 'client_price': 5000.0, 'customer_price': 6000.0},
    {'id': 152, 'name': 'مصفي فلافل خشن 26', 'size': None, 'note': None, 'quantity': 12, 'buy_price': 2750.0, 'client_price': 6000.0, 'customer_price': 7000.0},
    {'id': 154, 'name': 'مصفي فلافل خشن (أصلي) 28', 'size': None, 'note': None, 'quantity': 12, 'buy_price': 5500.0, 'client_price': 10000.0, 'customer_price': 12000.0},
    {'id': 155, 'name': 'طاوة تيفال 24', 'size': None, 'note': None, 'quantity': 20, 'buy_price': 8750.0, 'client_price': 13000.0, 'customer_price': 15000.0},
    {'id': 156, 'name': 'طاوة تيفال 26', 'size': None, 'note': None, 'quantity': 16, 'buy_price': 10000.0, 'client_price': 15000.0, 'customer_price': 18000.0},
    {'id': 157, 'name': 'طاوة تيفال 28', 'size': None, 'note': None, 'quantity': 16, 'buy_price': 10500.0, 'client_price': 16000.0, 'customer_price': 20000.0},
    {'id': 159, 'name': 'بطالة كچب لون أصفر', 'size': None, 'note': None, 'quantity': 7, 'buy_price': 910.0, 'client_price': 1250.0, 'customer_price': 2000.0},
    {'id': 160, 'name': 'بطالة كچب لون أحمر', 'size': None, 'note': None, 'quantity': 15, 'buy_price': 910.0, 'client_price': 1250.0, 'customer_price': 2000.0},
    {'id': 161, 'name': 'بطالة كچب لون أبيض', 'size': None, 'note': None, 'quantity': 31, 'buy_price': 910.0, 'client_price': 1250.0, 'customer_price': 2000.0},
    {'id': 162, 'name': 'جرس أوردر', 'size': None, 'note': None, 'quantity': 12, 'buy_price': 1750.0, 'client_price': 3000.0, 'customer_price': 5000.0},
    {'id': 163, 'name': 'كب كيك ألمنيوم', 'size': None, 'note': None, 'quantity': 12, 'buy_price': 750.0, 'client_price': 1500.0, 'customer_price': 2000.0},
    {'id': 164, 'name': 'كب كيك تيفال صغير', 'size': None, 'note': None, 'quantity': 12, 'buy_price': 750.0, 'client_price': 1000.0, 'customer_price': 1500.0},
    {'id': 165, 'name': 'كب كيك تيفال وسط', 'size': None, 'note': None, 'quantity': 12, 'buy_price': 750.0, 'client_price': 1500.0, 'customer_price': 2000.0},
    {'id': 166, 'name': 'كب كيك تيفال كبير', 'size': None, 'note': None, 'quantity': 2, 'buy_price': 1000.0, 'client_price': 2000.0, 'customer_price': 3000.0},
    {'id': 167, 'name': 'مكيالة ستيل عادي صغير', 'size': None, 'note': None, 'quantity': 2, 'buy_price': 400.0, 'client_price': 700.0, 'customer_price': 1000.0},
    {'id': 168, 'name': 'مكيالة ستيل عادي وسط', 'size': None, 'note': None, 'quantity': 2, 'buy_price': 800.0, 'client_price': 1400.0, 'customer_price': 2000.0},
    {'id': 169, 'name': 'مكيالة ستيل عادي كبير', 'size': None, 'note': None, 'quantity': 1, 'buy_price': 1200.0, 'client_price': 2100.0, 'customer_price': 3000.0},
    {'id': 170, 'name': 'مكيالة ستيل عادي كبير جداً', 'size': None, 'note': None, 'quantity': 2, 'buy_price': 1600.0, 'client_price': 2800.0, 'customer_price': 4000.0},
    {'id': 171, 'name': 'مصفي لحم مثرامة 22 فتحة 3.5ملم', 'size': None, 'note': None, 'quantity': 6, 'buy_price': 7500.0, 'client_price': 13000.0, 'customer_price': 15000.0},
    {'id': 172, 'name': 'مصفي لحم مثرامة 22 فتحة 4.5ملم', 'size': None, 'note': None, 'quantity': 12, 'buy_price': 7500.0, 'client_price': 13000.0, 'customer_price': 15000.0},
    {'id': 173, 'name': 'مصفي لحم مثرامة 22 فتحة 6ملم', 'size': None, 'note': None, 'quantity': 11, 'buy_price': 7500.0, 'client_price': 13000.0, 'customer_price': 15000.0},
    {'id': 174, 'name': 'مصفي لحم مثرامة 32 فتحة 3.5ملم', 'size': None, 'note': None, 'quantity': 6, 'buy_price': 9500.0, 'client_price': 13000.0, 'customer_price': 15000.0},
    {'id': 175, 'name': 'مصفي لحم مثرامة 32 فتحة 4.5ملم', 'size': None, 'note': None, 'quantity': 10, 'buy_price': 9500.0, 'client_price': 13000.0, 'customer_price': 15000.0},
    {'id': 176, 'name': 'مصفي لحم مثرامة 32 فتحة 6ملم', 'size': None, 'note': None, 'quantity': 11, 'buy_price': 9500.0, 'client_price': 13000.0, 'customer_price': 15000.0},
    {'id': 177, 'name': 'مصفي لحم مثرامة 32 فتحة 8ملم', 'size': None, 'note': None, 'quantity': 12, 'buy_price': 9500.0, 'client_price': 13000.0, 'customer_price': 15000.0},
    {'id': 178, 'name': 'مملحة ستيل فر صغير', 'size': None, 'note': None, 'quantity': 15, 'buy_price': 400.0, 'client_price': 700.0, 'customer_price': 1000.0},
    {'id': 182, 'name': 'مملحة ستيل فر وسط', 'size': None, 'note': None, 'quantity': 15, 'buy_price': 800.0, 'client_price': 1400.0, 'customer_price': 2000.0},
    {'id': 183, 'name': 'مملحة ستيل فر كبير', 'size': None, 'note': None, 'quantity': 14, 'buy_price': 1200.0, 'client_price': 2100.0, 'customer_price': 3000.0},
    {'id': 184, 'name': 'مملحة ستيل فر كبير جدا', 'size': None, 'note': None, 'quantity': 12, 'buy_price': 1600.0, 'client_price': 2800.0, 'customer_price': 4000.0},
    {'id': 185, 'name': 'مملحة زجاج فر كبير', 'size': None, 'note': None, 'quantity': 11, 'buy_price': 750.0, 'client_price': 1500.0, 'customer_price': 2000.0},
    {'id': 186, 'name': 'مملحة زجاج فر صغير', 'size': None, 'note': None, 'quantity': 4, 'buy_price': 600.0, 'client_price': 1000.0, 'customer_price': 1500.0},
    {'id': 187, 'name': 'صينية ألمنيوم 60x80 عمق 3 سم', 'size': None, 'note': None, 'quantity': 13, 'buy_price': 15000.0, 'client_price': 20000.0, 'customer_price': 25000.0},
    {'id': 188, 'name': 'صينية ألمنيوم مثقبة 60x80 عمق 3 سم', 'size': None, 'note': None, 'quantity': 13, 'buy_price': 15400.0, 'client_price': 20000.0, 'customer_price': 25000.0},
    {'id': 189, 'name': 'صينية عنب 32 سم', 'size': None, 'note': None, 'quantity': 120, 'buy_price': 425.0, 'client_price': 750.0, 'customer_price': 1000.0},
    {'id': 190, 'name': 'صينية بيتزا 26', 'size': '26', 'note': 'بيتزا', 'quantity': 47, 'buy_price': 1200.0, 'client_price': 2000.0, 'customer_price': 3500.0},
    {'id': 191, 'name': 'صينية بيتزا 29', 'size': '29', 'note': 'بيتزا', 'quantity': 78, 'buy_price': 1360.0, 'client_price': 3000.0, 'customer_price': 4000.0},
    {'id': 192, 'name': 'صينية بيتزا 32', 'size': '32', 'note': 'بيتزا', 'quantity': 11, 'buy_price': 1500.0, 'client_price': 3000.0, 'customer_price': 4500.0},
    {'id': 193, 'name': 'صينية بيتزا 36', 'size': '36', 'note': 'بيتزا', 'quantity': 20, 'buy_price': 1750.0, 'client_price': 3500.0, 'customer_price': 5000.0},
    {'id': 194, 'name': 'جدر ستيل يدة ذهبية 30', 'size': '30', 'note': 'سيت', 'quantity': 1, 'buy_price': 18000.0, 'client_price': 23000.0, 'customer_price': 30000.0},
    {'id': 195, 'name': 'جدر ستيل يدة ذهبية 35', 'size': '35', 'note': 'سيت', 'quantity': 1, 'buy_price': 20000.0, 'client_price': 28000.0, 'customer_price': 45000.0},
    {'id': 196, 'name': 'جدر ستيل يدة ذهبية 40', 'size': '40', 'note': 'سيت', 'quantity': 1, 'buy_price': 22000.0, 'client_price': 33000.0, 'customer_price': 55000.0},
    {'id': 197, 'name': 'جدر ستيل يدة ذهبية 45', 'size': '45', 'note': 'سيت', 'quantity': 1, 'buy_price': 24000.0, 'client_price': 37000.0, 'customer_price': 60000.0},
    {'id': 198, 'name': 'جدر ستيل يدة ذهبية 50', 'size': '50', 'note': 'سيت', 'quantity': 1, 'buy_price': 28000.0, 'client_price': 45000.0, 'customer_price': 70000.0},
    {'id': 199, 'name': 'جدر ستيل يدة ذهبية 60', 'size': '60', 'note': 'سيت', 'quantity': 1, 'buy_price': 33000.0, 'client_price': 50000.0, 'customer_price': 75000.0},
    {'id': 200, 'name': 'جدرية ألمنيوم 20', 'size': '20', 'note': 'سيت', 'quantity': 1, 'buy_price': 4000.0, 'client_price': 7000.0, 'customer_price': 10000.0},
    {'id': 201, 'name': 'جدرية ألمنيوم 24', 'size': '24', 'note': 'سيت', 'quantity': 1, 'buy_price': 5500.0, 'client_price': 8250.0, 'customer_price': 11000.0},
    {'id': 202, 'name': 'جدرية ألمنيوم 28', 'size': '28', 'note': 'سيت', 'quantity': 1, 'buy_price': 7000.0, 'client_price': 10500.0, 'customer_price': 14000.0},
    {'id': 203, 'name': 'جدرية ألمنيوم 32', 'size': '32', 'note': 'سيت', 'quantity': 1, 'buy_price': 8000.0, 'client_price': 12000.0, 'customer_price': 16000.0},
    {'id': 204, 'name': 'جدرية ألمنيوم 36', 'size': '36', 'note': 'سيت', 'quantity': 1, 'buy_price': 9500.0, 'client_price': 13750.0, 'customer_price': 19000.0},
    {'id': 205, 'name': 'جدرية ألمنيوم 40', 'size': '40', 'note': 'سيت', 'quantity': 1, 'buy_price': 11000.0, 'client_price': 15500.0, 'customer_price': 20000.0},
    {'id': 218, 'name': 'مطرقة لحم صغير مربعة', 'size': None, 'note': None, 'quantity': 12, 'buy_price': 2250.0, 'client_price': 3625.0, 'customer_price': 5000.0},
    {'id': 219, 'name': 'مطرقة لحم كبيرة دائرية', 'size': None, 'note': None, 'quantity': 11, 'buy_price': 5500.0, 'client_price': 7750.0, 'customer_price': 10000.0},
    {'id': 220, 'name': 'تختة بيتزا خشب دائري كبير', 'size': None, 'note': None, 'quantity': 20, 'buy_price': 3400.0, 'client_price': 5200.0, 'customer_price': 7000.0},
    {'id': 221, 'name': 'تختة بيتزا خشب دائري صغير', 'size': None, 'note': None, 'quantity': 20, 'buy_price': 3000.0, 'client_price': 4500.0, 'customer_price': 6000.0},
    {'id': 222, 'name': 'قداحة ياباني صغير', 'size': None, 'note': None, 'quantity': 12, 'buy_price': 1500.0, 'client_price': 2250.0, 'customer_price': 3000.0},
    {'id': 224, 'name': 'كرك بيتزا طويل ثلاثي مثقب', 'size': None, 'note': None, 'quantity': 10, 'buy_price': 13540.0, 'client_price': 18000.0, 'customer_price': 20000.0},
    {'id': 225, 'name': 'كرك بيتزا عادي قصير', 'size': None, 'note': None, 'quantity': 11, 'buy_price': 11000.0, 'client_price': 15000.0, 'customer_price': 18000.0},
    {'id': 226, 'name': 'كف مطبخ', 'size': None, 'note': None, 'quantity': 5, 'buy_price': 3000.0, 'client_price': 7000.0, 'customer_price': 10000.0},
    {'id': 227, 'name': 'مقص دجاج – أحمر', 'size': None, 'note': None, 'quantity': 4, 'buy_price': 2750.0, 'client_price': 8000.0, 'customer_price': 10000.0},
    {'id': 228, 'name': 'مقص دجاج – أزرق', 'size': None, 'note': None, 'quantity': 4, 'buy_price': 2750.0, 'client_price': 8000.0, 'customer_price': 10000.0},
    {'id': 230, 'name': 'مقص دجاج – أسود', 'size': None, 'note': None, 'quantity': 4, 'buy_price': 2750.0, 'client_price': 8000.0, 'customer_price': 10000.0},
    {'id': 231, 'name': 'مقص دجاج – خشب', 'size': None, 'note': None, 'quantity': 3, 'buy_price': 4500.0, 'client_price': 10000.0, 'customer_price': 15000.0},
    {'id': 232, 'name': 'مقشارة بطاطا دائرية', 'size': None, 'note': None, 'quantity': 11, 'buy_price': 3500.0, 'client_price': 7000.0, 'customer_price': 8000.0},
    {'id': 233, 'name': 'بلايس صينية بيتزا', 'size': None, 'note': None, 'quantity': 8, 'buy_price': 3750.0, 'client_price': 6000.0, 'customer_price': 10000.0},
    {'id': 234, 'name': 'دبوس أوردر', 'size': None, 'note': None, 'quantity': 24, 'buy_price': 2000.0, 'client_price': 4000.0, 'customer_price': 5000.0},
    {'id': 235, 'name': 'هراسة بطاطا يدوي', 'size': None, 'note': None, 'quantity': 10, 'buy_price': 2500.0, 'client_price': 5000.0, 'customer_price': 6000.0},
    {'id': 236, 'name': 'تختة دائري صغير', 'size': None, 'note': None, 'quantity': 2, 'buy_price': 40000.0, 'client_price': 60000.0, 'customer_price': 65000.0},
    {'id': 237, 'name': 'تختة دائري كبير', 'size': None, 'note': None, 'quantity': 2, 'buy_price': 50000.0, 'client_price': 70000.0, 'customer_price': 75000.0},
    {'id': 239, 'name': 'تختة مستطيل صغير 30x40', 'size': None, 'note': None, 'quantity': 6, 'buy_price': 5500.0, 'client_price': 8000.0, 'customer_price': 10000.0},
    {'id': 240, 'name': 'تختة مستطيل وسط 40x60', 'size': None, 'note': None, 'quantity': 2, 'buy_price': 10800.0, 'client_price': 15000.0, 'customer_price': 20000.0},
    {'id': 241, 'name': 'تختة مستطيل كبير 50x70', 'size': None, 'note': None, 'quantity': 4, 'buy_price': 17500.0, 'client_price': 25000.0, 'customer_price': 35000.0},
    {'id': 242, 'name': 'طاوة فلافل قياس 47', 'size': None, 'note': None, 'quantity': 4, 'buy_price': 13000.0, 'client_price': 20000.0, 'customer_price': 25000.0},
    {'id': 243, 'name': 'طاوة فلافل قياس 50', 'size': None, 'note': None, 'quantity': 4, 'buy_price': 15000.0, 'client_price': 25000.0, 'customer_price': 30000.0},
    {'id': 244, 'name': 'طاوة فلافل قياس 55', 'size': None, 'note': None, 'quantity': 3, 'buy_price': 17000.0, 'client_price': 30000.0, 'customer_price': 35000.0},
    {'id': 245, 'name': 'صينية بيتزا قياس 26', 'size': None, 'note': None, 'quantity': 47, 'buy_price': 1200.0, 'client_price': 2000.0, 'customer_price': 3500.0},
    {'id': 246, 'name': 'صينية بيتزا قياس 29', 'size': None, 'note': None, 'quantity': 78, 'buy_price': 1360.0, 'client_price': 2750.0, 'customer_price': 4000.0},
    {'id': 247, 'name': 'صينية بيتزا قياس 32', 'size': None, 'note': None, 'quantity': 11, 'buy_price': 1500.0, 'client_price': 3000.0, 'customer_price': 4500.0},
    {'id': 248, 'name': 'صينية بيتزا قياس 36', 'size': None, 'note': None, 'quantity': 20, 'buy_price': 1750.0, 'client_price': 3500.0, 'customer_price': 5000.0},
    {'id': 249, 'name': 'نجانة ميراد قياس 3٦', 'size': None, 'note': None, 'quantity': 9, 'buy_price': 3000.0, 'client_price': 5000.0, 'customer_price': 7000.0},
    {'id': 250, 'name': 'نجانة ميراد قياس 3٨', 'size': None, 'note': None, 'quantity': 10, 'buy_price': 3250.0, 'client_price': 6000.0, 'customer_price': 8000.0},
    {'id': 251, 'name': 'نجانة ميراد قياس 5٥', 'size': None, 'note': None, 'quantity': 12, 'buy_price': 6000.0, 'client_price': 10000.0, 'customer_price': 15000.0},
    {'id': 252, 'name': 'نجانة ميراد قياس 6٥', 'size': None, 'note': None, 'quantity': 11, 'buy_price': 8550.0, 'client_price': 15000.0, 'customer_price': 20000.0},
    {'id': 253, 'name': 'نجانة ميراد قياس 7٠', 'size': None, 'note': None, 'quantity': 12, 'buy_price': 10000.0, 'client_price': 20000.0, 'customer_price': 25000.0},
    {'id': 254, 'name': 'مصفي نجانة ميراد – قياس 3٦', 'size': None, 'note': None, 'quantity': 12, 'buy_price': 3250.0, 'client_price': 6000.0, 'customer_price': 8000.0},
    {'id': 255, 'name': 'مصفي نجانة ميراد – قياس 5٥', 'size': None, 'note': None, 'quantity': 12, 'buy_price': 7500.0, 'client_price': 10000.0, 'customer_price': 15000.0},
    {'id': 256, 'name': 'مصفي نجانة ميراد – قياس 5٥', 'size': None, 'note': None, 'quantity': 12, 'buy_price': 7500.0, 'client_price': 10000.0, 'customer_price': 15000.0},
    {'id': 257, 'name': 'مصفي نجانة ميراد – قياس 5٥', 'size': None, 'note': None, 'quantity': 12, 'buy_price': 7500.0, 'client_price': 10000.0, 'customer_price': 15000.0},
    {'id': 258, 'name': 'مصفي نجانة ميراد – قياس 5٥', 'size': None, 'note': None, 'quantity': 12, 'buy_price': 7500.0, 'client_price': 10000.0, 'customer_price': 15000.0},
]


# =================== لا تقم بتعديل الكود أدناه ====================================

def initialize_firebase():
    """Initializes the Firebase Admin SDK."""
    if not os.path.exists(SERVICE_ACCOUNT_KEY_PATH):
        print(f"Error: Service account key file not found at '{SERVICE_ACCOUNT_KEY_PATH}'")
        print("Please follow Step 4 and 5 in the script instructions.")
        return None
    try:
        cred = credentials.Certificate(SERVICE_ACCOUNT_KEY_PATH)
        if not firebase_admin._apps:
            firebase_admin.initialize_app(cred)
        print("Firebase Admin SDK initialized successfully.")
        return firestore.client()
    except Exception as e:
        print(f"Error initializing Firebase: {e}")
        print("Please ensure your service account key is valid.")
        return None

def get_store_id(db, join_code):
    """Fetches the store ID using its unique join code."""
    try:
        stores_ref = db.collection('stores')
        query = stores_ref.where('joinCode', '==', join_code).limit(1)
        results = list(query.stream())
        if not results:
            print(f"Error: No store found with join code '{join_code}'.")
            print("Please check the join code and that the store exists.")
            return None
        
        doc = results[0]
        print(f"Found store '{doc.to_dict().get('name')}' with ID: {doc.id}")
        return doc.id
    except Exception as e:
        print(f"Error fetching store ID: {e}")
        return None

def check_existing_products(db, store_id):
    """Checks if the store already has products."""
    try:
        items_ref = db.collection('items')
        query = items_ref.where('storeId', '==', store_id).limit(1)
        results = list(query.stream())
        return len(results) > 0
    except Exception as e:
        print(f"Warning: Could not check for existing products. Error: {e}")
        return False

def migrate_products(db, store_id, data):
    """Migrates product data to the 'items' collection in Firestore."""
    if not store_id:
        print("Migration aborted: Invalid store ID.")
        return

    items_ref = db.collection('items')
    batch = db.batch()
    count = 0
    total_items = len(data)
    
    print(f"Starting migration of {total_items} products...")

    for row in data:
        try:
            name = str(row['name']).strip()
            purchase_price = float(row['buy_price'])
            client_sale_price = float(row['client_price'])
            customer_sale_price = float(row['customer_price'])
            
            quantity_str = str(row.get('quantity', '0')).strip()
            quantity_in_stock = 0
            if quantity_str.isdigit():
                quantity_in_stock = int(quantity_str)
            else:
                print(f"Warning: Invalid quantity '{quantity_str}' for item '{name}'. Defaulting to 0.")

            measurements_parts = []
            size_val = str(row.get('size') or '').strip()
            note_val = str(row.get('note') or '').strip()

            if size_val and size_val not in ['None', '—']:
                measurements_parts.append(size_val)
            if note_val and note_val not in ['None', '—']:
                measurements_parts.append(note_val)
            
            measurements_str = " | ".join(measurements_parts)

            item_payload = {
                'name': name,
                'purchasePrice': purchase_price,
                'clientSalePrice': client_sale_price,
                'customerSalePrice': customer_sale_price,
                'quantityInStock': quantity_in_stock,
                'measurements': measurements_str,
                'notes': '', 
                'imageUrls': [], 
                'storeId': store_id,
                'createdAt': firestore.SERVER_TIMESTAMP
            }
            
            new_item_ref = items_ref.document()
            batch.set(new_item_ref, item_payload)
            count += 1
            
            if count % 400 == 0:
                print(f"Committing batch of 400 items... ({count}/{total_items})")
                batch.commit()
                batch = db.batch()

        except (ValueError, TypeError, KeyError) as e:
            print(f"Skipping row due to data error: {row}. Error: {e}")
            continue
            
    if count % 400 != 0 and count > 0:
        print(f"Committing final batch of {count % 400} items...")
        batch.commit()

    print(f"\nMigration complete. Successfully migrated {count} of {total_items} products.")

if __name__ == '__main__':
    print("Starting migration script...")
    db_client = initialize_firebase()
    if db_client:
        target_store_id = get_store_id(db_client, TARGET_STORE_JOIN_CODE)
        if target_store_id:
            if check_existing_products(db_client, target_store_id):
                print("\n\n\033[93m*** WARNING: This store already contains products! ***\033[0m")
                print("Running this script will ADD all products from the script to the existing ones.")
                print("It will NOT delete or overwrite existing products.")

            print(f"\nThis script will add {len(products_data)} product entries to the store with join code '{TARGET_STORE_JOIN_CODE}'.")
            
            # Stronger confirmation
            confirm_code = input(f"To confirm this action, please type the join code '{TARGET_STORE_JOIN_CODE}': ")
            if confirm_code.strip() == TARGET_STORE_JOIN_CODE:
                print("Confirmation successful. Starting migration...")
                migrate_products(db_client, target_store_id, products_data)
            else:
                print("\033[91mConfirmation failed. Migration cancelled by user.\033[0m")
    else:
        print("Could not connect to Firebase. Migration aborted.")
    