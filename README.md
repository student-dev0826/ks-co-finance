# KS. Co — Watch Business Finance Web App

Private mobile-first finance ledger for the two **KS. Co** partners. Built with **Next.js + Tailwind CSS + Supabase**, ready for free deployment on **Vercel**.

## Features Included
- **3-Account Vault Overview**: Real-time balances for Account 1 (Puhunan — Locked), Account 2 (OPEX), Account 3 (Utang Fund + Business Reserve), and Owner's Payday Pool with one-click Payday release.
- **5-Minute Nightly Closing & Transfer Slip**: Enter wholesale (₱99) and retail (₱199/₱219/₱249) counts to get exact peso transfer amounts and check off each bank transfer.
- **Utang & 6-Month Sinking Fund**: Tracks the fixed ₱3,500/month debt + ₱10,000 6-month sinking fund (₱1,700/month pace) with milestone progress.
- **Account 2 OPEX Log**: Tracks actual business spending against funded OPEX.
- **Live Seller Tracker**: Computes 4-5 hr base pay (₱350) + ₱15 delivered-only commission, RTS %, quota status (12+ target / 6+ break-even), and estimated net profit.
- **Weekly Sunday Stock Audit**: Counts physical watches on hand and flags missing stock value (₱88/pc).
- **Local Preview Mode**: Works immediately in the browser even before connecting Supabase.

---

## 5-Minute Deploy Guide (Supabase + Vercel — ₱0 Free Tier)

### Step 1: Set up Supabase (Database + Private 2-Partner Login)
1. Go to [supabase.com](https://supabase.com) and create a free project (e.g., `ks-co-finance`, Region: Singapore).
2. Open **SQL Editor → New Query**, paste the full contents of `supabase/schema.sql`, and click **Run**.
3. Lock the app strictly to the 2 KS. Co partners:
   - Go to **Authentication → Providers → Email** and turn **OFF** *"Confirm email"* (optional for faster setup) and go to **Authentication → Sign In / Providers** → turn **OFF** *"Allow new users to sign up"*.
   - Go to **Authentication → Users → Add User** and manually create ONLY your 2 partner accounts (email + password).
4. Go to **Project Settings → API** and copy:
   - `Project URL` → `NEXT_PUBLIC_SUPABASE_URL`
   - `anon public key` → `NEXT_PUBLIC_SUPABASE_ANON_KEY`

### Step 2: Deploy to Vercel
1. Push this folder (`ks-co-finance`) to a private GitHub repository.
2. Go to [vercel.com](https://vercel.com) → **Add New Project** → import your repo.
3. Under **Environment Variables**, add:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
4. Click **Deploy**. Open the live URL on both partners' phones and tap **Add to Home Screen**!

### Run Locally
```bash
npm install
npm run dev
```
Open `http://localhost:3000`. To test with Supabase locally, copy `.env.example` to `.env.local` and paste your Supabase keys.
