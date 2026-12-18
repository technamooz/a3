# راهنمای GitHub و Cloudflare برای Technamooz AI v2.0.0

این پروژه دو مسیر deploy دارد. برای انتشار عمومی و کاربران fork شده، مسیر اول توصیه می‌شود.

## مسیر اول: Deploy to Cloudflare

1. repository عمومی یا fork خودتان را در GitHub آماده کنید.
2. Deploy Button را باز کنید:
   `https://deploy.workers.cloudflare.com/?url=https://github.com/technamooz/technamooz-ai`
3. اگر fork دارید، URL fork خودتان را وارد کنید.
4. با Cloudflare account خودتان وارد شوید و نام Worker را انتخاب کنید.
5. اجازه دهید Deploy Button resourceهای account-specific مانند KV و D1 را provision و bindingها را configure کند.
6. در Cloudflare Dashboard، runtime secrets را در **Variables and Secrets** اضافه کنید.

این مسیر به ID حساب توسعه‌دهنده وابسته نیست. `wrangler.json` عمداً `kv_namespaces[].id` و `d1_databases[].database_id` ندارد تا resource کاربر دیگری وارد repository نشود.

## مسیر دوم: Workers Builds / Git integration

در Cloudflare Dashboard به مسیر **Workers & Pages → Create application → Workers → Connect to Git** بروید، repository و branch را انتخاب کنید و این مقادیر را قرار دهید:

```text
Build command:  npm run build
Deploy command: npm run deploy
```

`npm run deploy` ابتدا `npm run db:migrate:remote` و سپس `wrangler deploy --config wrangler.json` را اجرا می‌کند. پیش از فعال‌کردن deploy command باید D1 و KV account خودتان ساخته و bindingهای همان account در config یا Dashboard آماده شده باشند.

Build-time variables با runtime secrets متفاوت‌اند. این secrets را در Dashboard Worker تنظیم کنید، نه در `vars` یا source:

```text
ADMIN_PASSWORD
ENCRYPTION_KEY
TELEGRAM_BOT_TOKEN              # optional
TELEGRAM_WEBHOOK_SECRET         # optional
OPENROUTER_API_KEY              # optional
GROQ_API_KEY                    # optional
GEMINI_API_KEY                  # optional
```

`ADMIN_PASSWORD` پیش‌فرض ندارد و `ENCRYPTION_KEY` باید پایدار بماند؛ حذف یا rotate کردن آن credentialهای encrypted را غیرقابل‌خواندن می‌کند.

## مسیر سوم: GitHub Actions پیشرفته

Workflowهای زیر برای تیم‌هایی هستند که عمداً GitHub Actions را مدیریت می‌کنند:

- `.github/workflows/deploy.yml`: تست و deploy با config موقت `wrangler.deploy.json`
- `.github/workflows/migrate.yml`: migration دستی با confirmation دقیق `APPLY`

در GitHub Environment با نام `production` این موارد را تنظیم کنید:

**Repository/Environment Secrets**

```text
CLOUDFLARE_API_TOKEN
CLOUDFLARE_ACCOUNT_ID
```

**Environment Variables**

```text
CLOUDFLARE_KV_NAMESPACE_ID
CLOUDFLARE_D1_DATABASE_ID
```

IDهای KV و D1 باید متعلق به همان Cloudflare account باشند. API token را حداقل‌دسترسی بسازید و Global API Key استفاده نکنید. runtime secrets بالا را به GitHub Actions منتقل نکنید؛ آن‌ها باید در Worker تنظیم شوند.

ترتیب پیشنهادی Actions:

1. `npm ci`
2. `npm run check`
3. `npm test`
4. تنظیم یا بررسی runtime secrets
5. اجرای دستی workflow migration با ورودی `APPLY`
6. اجرای deploy workflow
7. بررسی `/health`، `/admin` و Web Chat

## توسعه و verification local

```bash
npm ci
npm run check
npm test
npm run test:sse
npm run db:migrate:local
npm exec --offline -- wrangler deploy --dry-run --config wrangler.json
```

برای installer local/advanced:

```bash
npm run setup
```

این installer مسیر اصلی Deploy Button یا Workers Builds نیست و برای کاربران عمومی لازم نیست.

## خطاهای رایج

- **Missing resource binding:** KV/D1 به account مقصد متصل نشده است؛ resourceهای همان account را bind کنید.
- **Migration permission error:** API token یا Cloudflare Build integration اجازهٔ D1 migration ندارد.
- **Admin login failure:** `ADMIN_PASSWORD` را در runtime secrets بررسی کنید؛ رمز پیش‌فرض وجود ندارد.
- **Provider بدون پاسخ:** provider key را در Admin panel یا runtime secret بررسی کنید؛ مقدار secret را log نکنید.
- **Deploy pass ولی chat fail:** `/health` و bindingهای `AI`, `KV`, `DB`, `ASSETS` را بررسی کنید و provider را از Admin panel test کنید.

## rollback و مرز verification

برای rollback کد، deployment قبلی یا commit سالم را استفاده کنید. برای schema، migration destructive اجرا نکنید و migrationهای جدید را additive نگه دارید. `ENCRYPTION_KEY` را برای rollback کد حذف نکنید.

در این workspace، syntax، test، local D1 migrations و Wrangler dry-run بررسی شده‌اند. GitHub integration واقعی، Deploy Button واقعی، Cloudflare account کاربر و production deploy در این session اجرا نشده‌اند.
