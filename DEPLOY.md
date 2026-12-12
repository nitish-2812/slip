# Deploying Slip (about 15 minutes)

You need two free accounts: **Neon** (database) and **Vercel** (hosting). No AI keys are needed.

## 1. Database: Neon

1. Go to https://neon.tech and sign up (Google sign-in is fine).
2. Create a project named `slip` in a region close to you (e.g. Asia Pacific, Singapore).
3. On the project dashboard, click **Connect**, and copy the connection string.
   It looks like `postgresql://user:pass@ep-xxx.ap-southeast-1.aws.neon.tech/neondb?sslmode=require`.

Tables and the demo company are created automatically on the first request.

## 2. Hosting: Vercel

Option A, CLI (run inside the `slip` folder):

```powershell
npx vercel login
npx vercel link
npx vercel env add DATABASE_URL production
npx vercel env add SESSION_SECRET production
npx vercel --prod
```

- For `DATABASE_URL`, paste the Neon string.
- For `SESSION_SECRET`, paste any long random string (generate one with the command below).

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Option B, GitHub: push this folder to a GitHub repo, then go to vercel.com → **Add New → Project** →
import the repo → add the same two environment variables → **Deploy**.

## 3. Check it

1. Open `https://<your-app>.vercel.app` and sign in with `demo@slip.test` / `slip-demo-2026`.
2. Go to **Connect Claude** and copy the link.
3. In claude.ai: **Settings → Connectors → Add custom connector** → paste the link.
4. In a new chat, attach a receipt and say "File this in Slip". Watch it appear in the inbox.

Optional: set `APP_URL=https://<your-app>.vercel.app` so the links Claude shows always use your main domain.
