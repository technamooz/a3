# گزارش بازبینی پروژه Technamooz AI v2.0.0

تاریخ به‌روزرسانی: ۲۰۲۶-۱۲-۱۸  
دامنه: backend، D1/KV، auth، Admin، Web Chat/PWA، Telegram، providerها، installer، Cloudflare config، CI، tests و documentation.

## وضعیت فعلی

- `wrangler.json` تنها config canonical است؛ `wrangler.toml` قدیمی و متناقض حذف شده است.
- `wrangler.json` هیچ `KV namespace ID` یا `D1 database ID` حساب خاصی را hardcode نمی‌کند.
- مسیر اصلی کاربران: Deploy Button یا Workers Builds Git integration.
- GitHub Actions در `.github/workflows/` مسیر advanced و optional است.
- runtime secrets در source، `vars` plaintext یا browser قرار نمی‌گیرند.
- default credential `admin/admin` وجود ندارد؛ `ADMIN_PASSWORD` باید runtime secret باشد.

## اصلاح مهم migration

در `migrations/0001_initial_schema.sql`، seedهای جدول `personas` شانزده column داشتند اما هر row پانزده value داشت. مقدار `style` برای هر ۱۶ persona اضافه شد. regression test مربوط به این قرارداد در `test/migrations.test.mjs` ثبت شده است.

هر دو migration زیر روی local D1 با موفقیت اجرا شده‌اند:

```text
0001_initial_schema.sql  ✅
0002_provider_error_logs.sql ✅
```

## Verification انجام‌شده

```text
npm run check       ✅
 npm test           ✅ 33 passed, 0 failed
npm run test:sse    ✅
npm run build       ✅
wrangler deploy --dry-run --config wrangler.json ✅
```

در dry-run هشدار config از نوع `Unexpected fields` وجود نداشت. تنها پیام محیطی Wrangler دربارهٔ ابزار پیشنهادی `cf` بود و failure محسوب نمی‌شود.

## اجزای بررسی‌شده

- Worker entrypoint و router در `src/index.js`
- authentication، PBKDF2، sessions و CSRF
- D1 access layer و KV store
- Web Chat، streaming/SSE، personas و provider adapters
- Admin routes، backup/restore و secret handling
- Telegram webhook، secret validation و user isolation
- PWA assets، service worker و public/admin separation
- installer، migration scripts و package scripts
- Workers Builds config، Deploy Button compatibility و GitHub Actions
- test suite، syntax checker و deployment dry-run

## مواردی که در این session قابل اثبات نیستند

اتصال واقعی به GitHub repository، اجرای واقعی Deploy Button، provision در Cloudflare account کاربر، remote D1 migration، production deploy، Telegram webhook واقعی و provider API call واقعی انجام نشده‌اند؛ بنابراین این flowهای external باید هنگام راه‌اندازی واقعی با account مقصد verify شوند.

## راهنمای اجرای canonical

برای کاربران عمومی، `README.md` و `GITHUB_CLOUDFLARE_DEPLOY_FA.md` را دنبال کنید. برای local/advanced:

```bash
npm ci
npm run check
npm test
npm run test:sse
npm run db:migrate:local
npm run dev
```

اجرای remote migration یا production deploy در این audit انجام نشده و بدون تأیید صریح کاربر نباید اجرا شود.
