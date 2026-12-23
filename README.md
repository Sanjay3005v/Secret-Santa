# 🎅 North Pole Secret Santa

A festive, real-time Secret Santa web app built with **Next.js (App Router)**, **Supabase (Postgres + Realtime)**, and **Gmail SMTP (Nodemailer)** — designed for simultaneous **mobile + laptop** rooms and free hosting on **Vercel**.

## Privacy & Security Guarantees

1. **Zero On-Screen Reveal**: Once the draw completes, neither phones nor laptops ever display who got whom. Matches are sent **strictly via email**.
2. **Host Privacy**: The room host can set the budget, update room details, remove duplicate participants before the draw, and trigger email resends — **without ever seeing any Secret Santa pairing**.
3. **Database-Level Isolation**: `assignments` and `room_secrets` have Row-Level Security enabled with **zero** client/Realtime policies; only server-side Next.js API routes using `SUPABASE_SERVICE_ROLE_KEY` can access them.

---

## 1. Set Up Supabase (Free Tier)

1. Create a free project at [supabase.com](https://supabase.com).
2. Open **SQL Editor** in your Supabase dashboard, paste the contents of `supabase/schema.sql`, and click **Run**.
3. Go to **Project Settings → API** and copy:
   - `Project URL` → `NEXT_PUBLIC_SUPABASE_URL`
   - `anon public` key → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `service_role` key → `SUPABASE_SERVICE_ROLE_KEY`

---

## 2. Set Up Gmail SMTP (Free, Sends to Any Email)

1. Enable **2-Step Verification** on your Google Account.
2. Go to Google Account → **Security → App passwords** and generate a 16-character App Password for "Mail".
3. Set:
   - `GMAIL_USER=your-email@gmail.com`
   - `GMAIL_APP_PASSWORD=xxxx xxxx xxxx xxxx` (without spaces)

---

## 3. Run Locally

```bash
cp .env.example .env.local
# Fill in your Supabase and Gmail values in .env.local
npm install
npm run dev
```

Run tests:
```bash
node --test src/lib/secret-santa.test.ts
```

---

## 4. Deploy Free on Vercel

1. Push this repo to GitHub.
2. Import the repository in [vercel.com](https://vercel.com).
3. Add all variables from `.env.example` in **Project Settings → Environment Variables**.
4. Click **Deploy**.
