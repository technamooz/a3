# Technamooz AI v2.0.0

پلتفرم متن‌باز چت هوش مصنوعی روی **Cloudflare Workers** با Web Chat، PWA، پنل مدیریت، Telegram bot، Workers AI، KV و D1.

> این پروژه برای هر کاربر باید با منابع Cloudflare همان کاربر deploy شود. هیچ `account ID`، `KV namespace ID` یا `D1 database ID` در repository hardcode نشده است.

## امکانات

- Web Chat ریسپانسیو و RTL با PWA، streaming و Markdown
- Admin panel در `/admin` برای تنظیم providerها، personaها، Telegram و backup/restore
- Telegram webhook با بررسی secret و fail-closed behavior
- Workers AI و providerهای remote مانند OpenRouter، Gemini، Groq، Mistral و Cohere
- D1 برای داده‌های ساختاریافته و KV برای settings، sessions، rate limits و cache
- migrations idempotent در `migrations/`
- تست‌های unit/integration و contract test برای مسیر Cloudflare

## سریع‌ترین مسیر پیشنهادی: Deploy to Cloudflare

برای repository عمومی، روی دکمهٔ زیر کلیک کنید و با Cloudflare account خودتان ادامه دهید:

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/technamooz/technamooz-ai)

این مسیر repository را clone می‌کند و در صورت پشتیبانی Deploy Button، resourceهای account-specific مانند KV و D1 را برای همان account provision و در config bind می‌کند. پس از اتمام deploy، runtime secrets را در Cloudflare Dashboard در بخش **Workers & Pages → Worker → Settings → Variables and Secrets** ثبت کنید.

اگر repository را fork کرده‌اید، URL fork خودتان را در Deploy Button وارد کنید.

## مسیر Workers Builds از GitHub

اگر از Dashboard مسیر **Workers & Pages → Create application → Workers → Connect to Git** را انتخاب می‌کنید:

1. repository و branch خودتان را انتخاب کنید.
2. Build command را `npm run build` قرار دهید.
3. Deploy command را `npm run deploy` قرار دهید.
4. در Wrangler config، bindingهای `KV` و `DB` باید به resourceهای account خودتان متصل شوند. مقدارهای account-specific را در repository عمومی commit نکنید.
5. runtime secrets را جداگانه در Dashboard بسازید؛ build-time variables و runtime secrets یکی نیستند.

`npm run deploy` ابتدا `npm run db:migrate:remote` و سپس deploy را اجرا می‌کند. بنابراین Deploy command فقط زمانی استفاده شود که D1 binding و دسترسی migration برای account مقصد آماده باشد.

## Secrets ضروری

حداقل این دو runtime secret را قبل از استفاده از پنل تنظیم کنید:

- `ADMIN_PASSWORD`: رمز قوی پنل؛ مقدار پیش‌فرض یا `admin/admin` وجود ندارد.
- `ENCRYPTION_KEY`: کلید تصادفی پایدار برای encryption credentialها؛ پس از ذخیره آن را rotate/delete نکنید مگر اینکه عمداً credentialهای رمز‌شده را invalidate کنید.

اختیاری:

- `TELEGRAM_BOT_TOKEN`
- `TELEGRAM_WEBHOOK_SECRET`
- `OPENROUTER_API_KEY`, `GROQ_API_KEY`, `GEMINI_API_KEY` و سایر provider keys
- `CF_ACCOUNT_ID`, `CF_API_TOKEN` فقط اگر قابلیت‌های Cloudflare API در پنل به آن‌ها نیاز داشته باشد

Secrets را در `vars` plaintext، GitHub repository، log یا frontend قرار ندهید.

## مسیر local/advanced با Wrangler

این مسیر برای توسعه‌دهنده‌ای است که می‌خواهد resourceها و GitHub Actions را خودش مدیریت کند؛ برای کاربران عادی مسیر اصلی نیست.

```bash
npm ci
npm run check
npm test
npm run test:sse
npm run db:migrate:local
npm run dev
```

برای ساخت resource در account خودتان و آماده‌سازی config، از installer تعاملی استفاده کنید:

```bash
npm run setup
```

Installer یک مسیر local/advanced است؛ Deploy Button و Workers Builds به آن وابسته نیستند. از `npx wrangler` شناور استفاده نکنید؛ scriptهای repository از Wrangler نصب‌شده در `node_modules` استفاده می‌کنند.

## GitHub Actions اختیاری

فایل‌های `.github/workflows/deploy.yml` و `.github/workflows/migrate.yml` برای تیم‌هایی هستند که می‌خواهند GitHub Actions را به‌صورت advanced path مدیریت کنند. راهنمای کامل در [GITHUB_CLOUDFLARE_DEPLOY_FA.md](GITHUB_CLOUDFLARE_DEPLOY_FA.md) است.

این مسیر به `CLOUDFLARE_API_TOKEN`، `CLOUDFLARE_ACCOUNT_ID` و IDهای resource در GitHub Variables نیاز دارد. این مقادیر با runtime secrets پروژه متفاوت‌اند.

## تست و verification

```bash
npm run check
npm test
npm run test:sse
npm run build
npm run db:migrate:local
npm exec --offline -- wrangler deploy --dry-run --config wrangler.json
```

در وضعیت فعلی، migrationهای `0001_initial_schema.sql` و `0002_provider_error_logs.sql` روی local D1 با موفقیت اجرا می‌شوند و seedهای ۱۶ persona با schema جدول منطبق هستند.

## معماری

```text
src/index.js       Worker entrypoint و router
src/routes/        APIهای user و admin
src/auth.js        password hashing، session و CSRF
src/db.js          D1 access layer
src/store.js       KV access layer
src/chat.js        chat orchestration و memory
src/providers.js   provider adapters و validation
src/telegram.js    Telegram webhook و commands
public/            Web Chat، Admin UI و PWA
migrations/        D1 migrations
scripts/            check، installer، migration و diagnostics
```

## راه‌اندازی Telegram

بعد از deploy، در Admin panel token و webhook secret را ثبت کنید و webhook را از همان پنل فعال کنید. مقدار secret را در URL عمومی، log یا client قرار ندهید.

## به‌روزرسانی

قبل از update از D1 backup بگیرید، سپس:

```bash
git pull
npm ci
npm run check
npm test
npm run deploy
```

Migrationها باید additive و backward-compatible باشند. برای rollback schema، migration destructive اجرا نکنید؛ rollback کد و rollback schema دو موضوع جدا هستند.

## محدودیت verification

تست‌های local، syntax، migration و dry-run در این workspace انجام شده‌اند. اتصال واقعی به GitHub، Deploy Button، Cloudflare account کاربر، providerهای بیرونی و production deploy در این session انجام نشده است.

## License

MIT — Technamooz AI، ساختهٔ Amir Parsa.
