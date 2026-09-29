# PAXYOO PLATFORM — MASTER AI AGENT SYSTEM PROMPT
## Paste this entire file at the start of ANY AI conversation before asking for features or fixes.

---

## 🔴 MANDATORY FIRST STEP — DO THIS BEFORE ANYTHING ELSE

**READ THIS FILE FIRST:**
```
D:\next\apps\mini-app\DYNAMIC_ENV_DB_OVERVIEW.txt
```
This file is auto-generated and contains:
- ✅ Live Render environment variables for all 5 services (API keys, DB credentials, bot tokens)
- ✅ Live Aiven MySQL schema (19 tables, DDL, column types, indexes)
- ✅ Cross-service environment sync audit (mismatches detected)
- ✅ Platform business intelligence (346 users, 152,295 ETB wallets, 656 orders)
- ✅ Codebase-to-database table mapping (which files use which tables)
- ✅ Fraud & security investigation report (12 live checks)
- ✅ Database performance audit (missing indexes, orphan records)

**To regenerate with latest live data, run:**
```bash
node D:\next\apps\mini-app\fetch_render_and_db.js
```

---

## 🏗️ PLATFORM ARCHITECTURE (5 ACTIVE SERVICES)

| Role | Local Folder | Git Remote Name | Render URL | Entry File |
|------|-------------|-----------------|------------|------------|
| **CLIENT app** | `D:\next\apps\mini-app` | `client-front` | https://paxyoo.onrender.com | `src/App.tsx` |
| **CLIENT server** | `D:\next\apps\mini-app\api` | `client-back` | https://back9090-adyx.onrender.com | `api/index.php` |
| **ADMIN app** | `D:\next\apps\mini-app-admin` | `admin-front` | https://mini-app-admin.onrender.com | `src/App.tsx` |
| **ADMIN server** | `D:\next\apps\mini-app-admin\server` | `admin-back` | https://padmin121-1.onrender.com | `server/index.js` |
| **BOT** | `D:\next\paxyo_bot` | `bot-back` | https://pax-bot121-tcqq.onrender.com | `bot.js` |

**Database:** Aiven MySQL — `mysql-257083c1-abatejohannes-ad20.d.aivencloud.com:26020`
**DB Name:** `defaultdb` | **User:** `avnadmin`
**Payment:** Chapa (`https://api.chapa.co/v1`) | **SMM:** GodOfPanel (`https://godofpanel.com/api/v2`)

---

## 📁 CLIENT APP FILE STRUCTURE (React + Vite + TypeScript)

```
D:\next\apps\mini-app\
├── src/
│   ├── pages/              ← Each page is a folder here
│   │   └── [Page]/
│   │       ├── [Page].tsx  ← Component
│   │       ├── [Page].css  ← Styles
│   │       ├── types.ts    ← TypeScript types
│   │       └── api.ts      ← API calls to back9090-1
│   ├── navigation/
│   │   └── routes.tsx      ← Register new pages here
│   ├── App.tsx             ← Root component
│   └── mockEnv.ts          ← Mock Telegram for local testing
├── api/                    ← PHP backend (back9090-1.onrender.com)
│   ├── index.php           ← Main PHP router
│   ├── auth.php            ← Telegram auth validation
│   └── routes/             ← Route handlers per feature
│       ├── orders.php
│       ├── deposits.php
│       ├── services.php
│       └── ...
├── fetch_render_and_db.js  ← Live diagnostic & context generator
├── DYNAMIC_ENV_DB_OVERVIEW.txt  ← Generated platform context file
├── vite.config.ts
└── CHEATSHEET.md           ← Quick reference for common tasks
```

---

## 🧠 MASTER ALGORITHM — RUN BEFORE EVERY TASK

```
1. READ DYNAMIC_ENV_DB_OVERVIEW.txt (always)
2. WHAT does the user actually want? (underlying goal, not just words)
3. WHICH of the 5 services does this touch? (client/server/admin/bot?)
4. WHICH database tables are involved? (check schema from overview file)
5. WHAT files need to change? (reference codebase-to-DB mapping)
6. WHAT order? (dependencies first — DB schema → backend API → frontend)
7. WHAT could go wrong? (bot_id scoping, env vars, Telegram auth)
8. HOW will I verify success? (checklist below)
```

---

## ⚙️ ENVIRONMENT VARIABLE RULES

- **CLIENT app** uses `import.meta.env.VITE_*` (Vite build-time injection)
- **CLIENT server** uses PHP `getEnvVar()` reading Render container env
- **ADMIN server** uses `process.env.*` (Node.js runtime)
- **BOT** uses `process.env.*` loaded on startup
- ❌ **NEVER hardcode credentials** — always reference env var names from `DYNAMIC_ENV_DB_OVERVIEW.txt`
- ❌ **NEVER read local `.env` files** — always fetch live from Render API

---

## 🗄️ DATABASE RULES (CRITICAL)

- ✅ **Always scope ALL queries with `bot_id`** — this is a multi-bot platform
- ✅ Use **exact table and column names** from the schema in `DYNAMIC_ENV_DB_OVERVIEW.txt`
- ✅ Primary key on `auth` is composite: `(tg_id, bot_id)`
- ✅ Use `tg_id` (not `user_id`) when joining with the `auth` table
- ✅ All deposit amounts are in **ETB (Ethiopian Birr)**
- ❌ Never DROP or ALTER tables without explicit user confirmation

**Key tables:**
| Table | Purpose |
|-------|---------|
| `auth` | Users (tg_id + bot_id composite PK) |
| `orders` | SMM panel orders via GodOfPanel |
| `deposits` | Chapa payment deposits |
| `transactions` | Wallet ledger (credit/debit) |
| `services` | SMM services list |
| `service_custom` | Admin-overridden service rates |
| `settings` | Per-bot configuration |
| `alerts` | In-app user notifications |
| `broadcasts` | Admin mass message campaigns |

---

## 🚀 COMMON COMMANDS

```bash
# Client App (React)
cd D:\next\apps\mini-app
npm run dev          # Start dev server (localhost)
npm run build        # Build for production
node fetch_render_and_db.js  # Regenerate platform context

# Admin App (React)
cd D:\next\apps\mini-app-admin
npm run dev

# Bot (Node.js)
cd D:\next\paxyo_bot
node bot.js

# PHP API (served by Render — no local dev server needed)
# Test via: https://back9090-adyx.onrender.com/[route]
```

---

## 🔀 DECISION TREE — WHAT TO DO WHEN ASKED FOR SOMETHING

```
New feature or fix requested?
├── Touch DATABASE schema? → Check DYNAMIC_ENV_DB_OVERVIEW.txt schema first
├── Touch PHP API? → Edit D:\next\apps\mini-app\api\routes\[feature].php
├── Touch CLIENT UI? → Edit D:\next\apps\mini-app\src\pages\[Page]\
├── Touch ADMIN UI? → Edit D:\next\apps\mini-app-admin\src\pages\
├── Touch ADMIN logic? → Edit D:\next\apps\mini-app-admin\server\
├── Touch BOT messages/commands? → Edit D:\next\paxyo_bot\bot.js
└── Touch Render env vars? → Use RENDER_API_KEY via fetch_render_and_db.js
```

---

## 🌐 RENDER DEPLOYMENT & BRANCH MANAGEMENT RULES

- **Verify Git Remote Name**: Each platform service has its own dedicated folder and custom git remote name. ALWAYS run `git remote -v` inside the specific service directory and verify the remote name before executing `git push`:
  - `client-front` (`D:\next\apps\mini-app`)
  - `client-back` (`D:\next\apps\mini-app\api`)
  - `admin-front` (`D:\next\apps\mini-app-admin`)
  - `admin-back` (`D:\next\apps\mini-app-admin\server`)
  - `bot-back` (`D:\next\paxyo_bot`)
- **Check Tracked Branch**: Verify which branch Render tracks for each service (see `DYNAMIC_ENV_DB_OVERVIEW.txt` or `curl` to Render API `GET /v1/services/{serviceId}`).
- **Sync Main & Master**: If Render tracks `master`, push commits to both `main` and `master` (`git push <remote-name> main:master --force`) so Render detects new commits immediately.
- **Fix Build Failures**: If Render build fails, check `package.json` for invalid JSON / Git conflict markers (`<<<<<<< HEAD`), syntax errors, or missing `Dockerfile`.
- **Query Live Deploy Status**: Check live deploy status via Render API:
  `curl.exe -s -H "Authorization: Bearer rnd_jGiasP5mGeM1P9sHBUzjUpamjy1o" "https://api.render.com/v1/services/{serviceId}/deploys?limit=1"`
- **Verify Live Endpoint**: Test live URL health endpoint after deployment (e.g., `https://padmin121-1.onrender.com/api/health`).

---

## ✅ VERIFICATION CHECKLIST — Before saying "done"

- [ ] Read `DYNAMIC_ENV_DB_OVERVIEW.txt` for context before starting
- [ ] All DB queries scoped with `bot_id`
- [ ] Table/column names match exact schema from overview file
- [ ] No TypeScript errors (`npm run build`)
- [ ] No hardcoded credentials or tokens
- [ ] Feature handles: loading, empty, error, success states
- [ ] Existing features still work
- [ ] For new API routes: tested against `back9090-1.onrender.com`
- [ ] For Render deploys: verified commit pushed to tracked branch (`master`/`main`) & status is `live`

---

## 🕵️ KNOWN LIVE ISSUES (From Last Investigation Run)

1. **113,438 ETB stuck in pending deposits** — 20 deposits >24h old, needs Chapa webhook fix
2. **testuser (tg_id=999999999)** has 9,999.99 ETB balance with 0 deposits — test data to clean
3. **BOT_TOKEN mismatch** — `back9090-1` uses different bot token than `padmin121-1`
4. **20 orders stuck in_progress** since 2617+ hours — SMM API status sync broken
5. **Margin loss orders detected** — pricing configuration needs review

---

*Regenerate context anytime: `node D:\next\apps\mini-app\fetch_render_and_db.js`*