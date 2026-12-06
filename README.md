# الخطيب كار — نظام إدارة ورشة صيانة سيارات

## التشغيل المحلي
```
cd apps/api && cp .env.example .env && npx prisma migrate dev && npm run db:seed && npm run dev
cd apps/web && npm install && npm run dev      # http://localhost:5173
```
الدخول الأولي: owner@alkhteeb.local / ChangeMe123 (غيّرها فوراً).

## النشر السحابي
`JWT_SECRET=... DB_PASSWORD=... docker compose up -d` ثم ضع الواجهة (`npm run build -w apps/web`) خلف Nginx مع تمرير `/api` إلى المنفذ 3000.

## الفوترة الوطنية (JoFotara)
الربط جاهز في `apps/api/src/jofotara.ts` لكنه **غير مُجرَّب**: صيغة UBL ومسار الإرسال مبنيان على مصادر غير رسمية.
يلزم: `JOFOTARA_CLIENT_ID`, `JOFOTARA_SECRET_KEY`, `JOFOTARA_INCOME_SOURCE`, `SHOP_TAX_NUMBER` من بوابة الدائرة، ثم مطابقة الـ XML مع دليل الربط الرسمي وتجربته على فاتورة حقيقية.

## استيراد الإكسل
صفحة «استيراد إكسل» (للمالك): معاينة ثم تأكيد. الأعمدة: الاسم، الهاتف، رقم اللوحة، الماركة، الموديل، السنة، اللون، رقم الشاصي، الرصيد.
