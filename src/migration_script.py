
import sqlite3
import requests
import json
import os
import sys

# ================================ إعدادات السكربت والتحقق من Firebase =================================
#
#  !!! هام جدًا: قبل تشغيل هذا السكربت، تحتاج إلى إعداد شيئين: !!!
#  1. ملف قاعدة البيانات المحلي.
#  2. مفتاح API من داخل التطبيق ومعرف المتجر.
#
#  الخطوة 1: تجهيز قاعدة البيانات
#    - تأكد من وجود ملف قاعدة بيانات SQLite بامتداد `.db` في نفس المجلد الذي يوجد فيه هذا السكربت.
#    - قم بتحديث اسم ملف قاعدة البيانات في المتغير أدناه.
#
DB_FILE_NAME = 'gtxh.db' # <-- تأكد من أن هذا هو اسم ملف قاعدة البيانات الصحيح
#
#  الخطوة 2: الحصول على معرف المتجر (Store ID)
#    - افتح التطبيق في المتصفح واختر المتجر الذي تريد ترحيل البيانات إليه.
#    - من داخل التطبيق، اذهب إلى "إدارة المتاجر". بجانب اسم المتجر، ستجد معرف المتجر.
#    - **ملاحظة:** ستحتاج إلى إدخال هذا المعرف عند تشغيل السكربت.
#
#  الخطوة 3: إنشاء مفتاح API داخل التطبيق
#    - في صفحة "إدارة المتاجر"، بجانب المتجر المستهدف، اضغط على أيقونة مفتاح API (برتقالية).
#    - أنشئ مفتاحًا جديدًا (مثلاً، باسم "سكربت الترحيل").
#    - **هام:** انسخ المفتاح الذي سيظهر لك فورًا واحفظه. لن يظهر مرة أخرى.
#
#  الخطوة 4: أدخل مفتاح الـ API هنا
#    - الصق مفتاح الـ API الذي أنشأته للتو في المتغير أدناه.
#
API_KEY = 'YOUR_API_KEY_HERE' # <-- الصق مفتاح الـ API هنا
#
#  الخطوة 5: أدخل رابط التطبيق
#    - **إذا كان تطبيقك يعمل محليًا على جهاز الكمبيوتر:**
#      1. ابحث عن عنوان IP المحلي لجهاز الكمبيوتر (مثل 192.168.1.X).
#      2. استبدل الرابط أدناه بعنوان IP هذا متبوعًا بـ 3000.
#      3. مثال: APP_BASE_URL = 'http://192.168.1.5:3000'
#    - **إذا كان تطبيقك مستضافًا على Firebase (كما في حالتك):**
#      1. استخدم رابط الاستضافة العام الذي يوفره Firebase.
#      2. مثال: APP_BASE_URL = 'https://studio--daftar-g58hn.us-central1.hosted.app'
#
APP_BASE_URL = 'https://studio--daftar-g58hn.us-central1.hosted.app' # <-- هذا هو الرابط الصحيح لتطبيقك المستضاف
#
#  الخطوة 6: تثبيت المكتبات المطلوبة
#    - افتح الطرفية (Terminal) في هذا المجلد وقم بتشغيل الأمر:
#      pip install requests
#
#  الخطوة 7: تشغيل السكربت
#    - بعد إكمال الخطوات السابقة، قم بتشغيل السكربت من الطرفية بالأمر:
#      python migration_script.py
#
# =================================================================================

def migrate_products_via_api(db_path, base_url, store_id, api_key):
    if not os.path.exists(db_path):
        print(f"Error: Database file not found at '{db_path}'.")
        return

    if api_key == 'YOUR_API_KEY_HERE' or not api_key:
        print("Error: Please replace 'YOUR_API_KEY_HERE' with your actual API key.")
        return

    print(f"Connecting to database: {db_path}")
    conn = sqlite3.connect(db_path)
    conn.row_factory = sqlite3.Row
    cursor = conn.cursor()

    try:
        cursor.execute("SELECT * FROM products ORDER BY id")
        products = cursor.fetchall()
        total_products = len(products)
        print(f"Found {total_products} products to migrate to store ID {store_id}.")
        
        api_endpoint = f"{base_url}/api/v1/{store_id}/items"
        headers = {
            'Content-Type': 'application/json; charset=utf-8',
            'X-API-Key': api_key
        }
        
        migrated_count = 0
        failed_count = 0

        for i, row in enumerate(products):
            try:
                measurements_parts = []
                size_val = str(row['size'] or '').strip()
                note_val = str(row['note'] or '').strip()
                
                # تجاهل القيم التي لا تحمل معنى
                if size_val and size_val.lower() not in ['none', '—', '']:
                    measurements_parts.append(size_val)
                if note_val and note_val.lower() not in ['none', '—', '']:
                    measurements_parts.append(note_val)
                
                measurements_str = " | ".join(measurements_parts) if measurements_parts else None

                quantity_str = str(row['quantity'] or '0').strip()
                quantity_val = 0
                if quantity_str.isdigit():
                    quantity_val = int(quantity_str)
                
                payload = {
                    "name": str(row['name']).strip(),
                    "purchasePrice": float(row['buy_price']),
                    "clientSalePrice": float(row['client_price']),
                    "customerSalePrice": float(row['customer_price']),
                    "quantityInStock": quantity_val,
                }
                
                # إضافة القياسات فقط إذا كانت موجودة
                if measurements_str:
                    payload["measurements"] = measurements_str

                progress = (i + 1) / total_products
                progress_bar = '█' * int(progress * 20)
                sys.stdout.write(f"\rMigrating: [{progress_bar:<20}] {i+1}/{total_products} - {payload['name']}")
                sys.stdout.flush()

                response = requests.post(api_endpoint, headers=headers, data=json.dumps(payload, ensure_ascii=False).encode('utf-8'))

                if response.status_code == 201:
                    migrated_count += 1
                else:
                    failed_count += 1
                    print(f"\nFailed to migrate product '{payload['name']}'. Status: {response.status_code}, Response: {response.text}")
            
            except (ValueError, TypeError, KeyError) as e:
                failed_count += 1
                print(f"\nSkipping row due to data error: {dict(row)}. Error: {e}")
                continue

        print(f"\n\nMigration complete.")
        print(f"Successfully migrated: {migrated_count}")
        print(f"Failed to migrate: {failed_count}")

    except sqlite3.Error as e:
        print(f"Database error: {e}")
    finally:
        conn.close()


if __name__ == '__main__':
    print("="*60)
    print("Starting API-based migration script...")
    print("Please ensure you have updated all required variables in this script.")
    print("="*60)
    
    print("\n\n*** ACTION REQUIRED ***")
    print("The API requires the internal Store ID to send data to the correct store.")
    print("Please find your Store ID:")
    print("1. Go to your application and select the target store.")
    print("2. Go to 'Store Management' from the settings menu.")
    print("3. You will find the Store ID next to the store name.")
    
    target_store_id = input("Please paste the Store ID here and press Enter: ").strip()

    if not target_store_id:
        print("Error: Store ID cannot be empty. Aborting.")
    else:
        migrate_products_via_api(DB_FILE_NAME, APP_BASE_URL, target_store_id, API_KEY)

    