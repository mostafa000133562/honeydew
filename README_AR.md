# honeydew. — Production Starter on Render

هذا المشروع نسخة إنتاج مبدئية لنظام إدارة نشاط ملابس حريمي، مهيأ للرفع على Render كـ Web Service واحد مع PostgreSQL.

## الموجود داخل المشروع

- React Frontend
- Node.js / Express Backend
- PostgreSQL Database
- Prisma ORM + Migration
- Login آمن باستخدام Cookie HttpOnly + JWT
- تشفير كلمات المرور باستخدام bcrypt
- صلاحيات Admin / Accounts
- Rate Limiting على تسجيل الدخول
- Audit Log للحركات المهمة
- Dashboard
- Products + Cost Components
- Materials + Suppliers + Payables
- Sales + Collections + Stock Deduction
- Product Card / Stock Movement
- Settings + User Management

## بيانات الدخول التجريبية بعد الـ seed

```text
admin / admin123
accounts / accounts123
```

غيّر كلمات المرور فورًا بعد أول دخول.

## التشغيل المحلي Local

### 1) تثبيت المتطلبات

```bash
npm install
```

### 2) تجهيز متغيرات البيئة

انسخ الملف:

```bash
cp .env.example .env
```

ثم عدّل `DATABASE_URL` حسب قاعدة PostgreSQL عندك.

### 3) إنشاء الجداول

```bash
npx prisma migrate dev
```

### 4) إضافة بيانات تجريبية

```bash
npm run seed
```

### 5) تشغيل المشروع

```bash
npm run dev
```

- Frontend: `http://localhost:5173`
- Backend: `http://localhost:10000`

## الرفع على Render — Production

### الطريقة الأسهل: Blueprint

1. ارفع المشروع على GitHub.
2. افتح Render.
3. اختر **New → Blueprint**.
4. اختار الـ GitHub Repository.
5. Render سيقرأ ملف `render.yaml` وينشئ:
   - Web Service
   - PostgreSQL Database
   - Environment Variables
6. بعد أول Deploy، افتح Shell للـ Web Service وشغّل:

```bash
npm run seed
```

بعدها افتح رابط Render وسجل دخول.

## ملاحظات مهمة للأمان

- لا تحفظ `.env` على GitHub.
- لا تستخدم `admin123` في التشغيل الحقيقي.
- اجعل `JWT_SECRET` طويل وعشوائي.
- استخدم خطة مدفوعة أو Backup خارجي إذا البيانات مهمة.
- فعّل Custom Domain + HTTPS من Render.
- راقب Audit Logs دوريًا.

## Build / Start Commands لو هتعمل Web Service يدويًا

```text
Build Command:
npm install && npx prisma generate && npx prisma migrate deploy && npm run build

Start Command:
npm run start
```

## Environment Variables المطلوبة على Render

```env
DATABASE_URL=Render Postgres connection string
JWT_SECRET=random secure secret
NODE_ENV=production
BCRYPT_ROUNDS=12
```

