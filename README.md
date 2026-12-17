# Cemetery Records

A simple, mobile-friendly web app that helps small cemeteries (churches, towns, family cemeteries) digitize their records.

- **Accounts:** each cemetery is its own account. Staff only ever see their own cemetery's data.
- **Ledger digitizing:** upload photos of old burial books. AI (Claude) drafts the records, and staff check and approve each one next to the photo.
- **Plot map:** a clickable map of sections, rows and plots, color-coded by status. Staff can add headstone photos and GPS from a phone.
- **Public page:** families search by name, see the plot on the map, and ask about buying an available plot.
- **Export:** download every record as CSV files and every photo in a zip file at any time.

---

## Why this stack

| Piece | What it does | Why it was chosen |
| --- | --- | --- |
| **Next.js** | Builds both the staff screens and the public pages | The most widely used web framework, with lots of tutorials and help available |
| **Supabase** | Database, staff logins and photo storage | One service instead of three. Its "row level security" rules make the **database itself** refuse to show one cemetery's data to another cemetery's staff |
| **Vercel** | Puts the site online | Made by the Next.js team. You connect GitHub and it publishes automatically |
| **Claude** | Reads handwriting on ledger photos | Strong at reading old documents. It's only used when someone uploads a page |
| **Tailwind CSS** | Styling | Keeps the look consistent and mobile-friendly without separate style files |

### How the main rules work

- **Nothing is final until a person approves it.** AI results are saved as *drafts*. Only *approved* records appear on the public page and the map.
- **Every AI-drafted record keeps a link to the photo of the ledger page it came from.** You can open it from the record at any time.
- **Approving a record puts it on the map.** If the record has a section, row and plot, that plot is marked *occupied* (and created if it didn't exist yet).
- **Dates are stored exactly as written** (for example "abt 1860" or "Mar 1887"), because old ledgers are rarely complete.
- **The public page never shows plot owners, notes or drafts.** It only shows names and dates of approved burials, plot status and headstone photos.
- **Photos are private.** They're shown through links that expire after an hour.

---

## Part 1: Run it on your own computer

You'll need to install a few free tools once.

1. **Node.js** (version 20 or newer): download the "LTS" version from <https://nodejs.org> and install it.
2. **Docker Desktop**: from <https://www.docker.com/products/docker-desktop>. It runs a private copy of the database on your computer. Open Docker Desktop and leave it running.
3. Open a terminal (on a Mac: the **Terminal** app; on Windows: **PowerShell**) and go to the project folder:
   ```bash
   cd path/to/cemetery-app
   ```
4. Install the project's building blocks (this takes a minute or two):
   ```bash
   npm install
   ```
5. Start the local database. The first time, this downloads several hundred MB:
   ```bash
   npx supabase start
   ```
   When it finishes, it prints a list of settings. You need **API URL**, **Publishable key** and **Secret key**. You can print them again any time with `npx supabase status`.
6. Make your settings file: copy `.env.example` to a new file named `.env.local`, and fill in:
   ```
   NEXT_PUBLIC_SUPABASE_URL=<API URL>
   NEXT_PUBLIC_SUPABASE_ANON_KEY=<Publishable key>
   SUPABASE_SERVICE_ROLE_KEY=<Secret key>
   ANTHROPIC_API_KEY=<your Claude API key, or leave blank for now>
   ```
   To get a Claude API key, sign up at <https://platform.claude.com>, add a few dollars of credit, and create a key under **API keys**. If you leave it blank, the app still works, and staff type the records in by hand next to the photo.
7. Load the sample cemetery:
   ```bash
   npm run seed
   ```
8. Start the app:
   ```bash
   npm run dev
   ```
9. Open <http://localhost:3000> in your browser.
   - **Staff login:** `demo@example.com` / `willowcreek-demo`
   - **Public page:** <http://localhost:3000/c/willow-creek>

To stop, press `Ctrl + C` in the terminal. To stop the database too, run `npx supabase stop`.

### What's in the demo

"Willow Creek Cemetery" is fictional. It has three sections (A, B, C) with 114 plots, 28 approved burials, sold and reserved plots, two headstone photos with GPS, two inquiries, and one **ledger page waiting for review**. Open **Ledger pages → Interment book 1, page 1** to try the review screen. One AI draft has a deliberate spelling mistake ("Abernathey") for you to fix before approving.

---

## Part 2: Put it online

This takes about 30 minutes the first time. You'll create three free accounts: **GitHub** (stores the code), **Supabase** (database) and **Vercel** (website).

### Step 1: Put the code on GitHub

1. Create a free account at <https://github.com> if you don't have one.
2. Create a new **private** repository (for example `cemetery-app`). If the code is already in a GitHub repository, skip to Step 2.
3. Upload the code. The easiest way for non-developers is **GitHub Desktop** (<https://desktop.github.com>): *File → Add local repository*, choose the `cemetery-app` folder, then *Publish repository*.

> The `.env.local` file holds your secret keys. It's listed in `.gitignore`, so it is never uploaded. Keep it that way.

### Step 2: Create the online database (Supabase)

1. Sign up at <https://supabase.com> and click **New project**. Pick a region near your customers and save the database password somewhere safe.
2. When it's ready, set up the tables. In your terminal, in the project folder:
   ```bash
   npx supabase login
   npx supabase link --project-ref <your-project-ref>
   npx supabase db push
   ```
   The project ref is the code in your Supabase project's web address (`https://supabase.com/dashboard/project/<project-ref>`). `db push` creates all the tables, security rules and the private photo storage.
3. In Supabase, go to **Project Settings → API Keys** and copy the **Project URL**, the **Publishable key** and a **Secret key**.
4. Go to **Authentication → URL Configuration** and set **Site URL** to your website address (you'll get it from Vercel in Step 3, for example `https://cemetery-app.vercel.app`). Add `https://<your-site>/auth/confirm` under **Redirect URLs**.
5. Under **Authentication → Emails**, change the **Confirm signup** template link to:
   ```
   {{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email
   ```
   New cemeteries then confirm their email and come back to finish setting up.
   Supabase's built-in email sender is only meant for testing and sends a few emails per hour. Before real customers sign up, connect an email service (for example Resend or Postmark) under **Authentication → Emails → SMTP Settings**.

### Step 3: Publish the website (Vercel)

1. Sign up at <https://vercel.com> using your GitHub account.
2. Click **Add New → Project**, choose your `cemetery-app` repository, and click **Import**.
3. Before clicking Deploy, open **Environment Variables** and add:

   | Name | Value |
   | --- | --- |
   | `NEXT_PUBLIC_SUPABASE_URL` | Supabase Project URL |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase Publishable key |
   | `SUPABASE_SERVICE_ROLE_KEY` | Supabase Secret key |
   | `ANTHROPIC_API_KEY` | Your Claude API key |

4. Click **Deploy**. After a couple of minutes you get a web address. Put it into Supabase (Step 2, point 4) if you haven't yet.
5. **Optional:** add the demo cemetery to the online database too. Copy the four values above into your local `.env.local` temporarily, run `npm run seed`, then put your local values back. Skip this if you don't want a demo account online. If you do keep it, change the demo password.

From now on, every change pushed to GitHub is published automatically.

### Step 4: Use your own domain (optional)

In Vercel: **Project → Settings → Domains**, add your domain, and follow the instructions for your domain provider. Then update the Site URL in Supabase.

---

## What it costs to run

Checked December 2026. Prices change, so check the pricing pages before you rely on them.

- **Supabase Free:** 500 MB database, 1 GB photo storage, up to 2 projects. Free projects **pause after a week with no activity**, so it suits demos and testing. **Supabase Pro** is from $25/month, with 100 GB photo storage, daily backups and no pausing. Use Pro once real cemeteries depend on it. ([pricing](https://supabase.com/pricing))
- **Vercel Hobby** is free but only for personal, non-commercial projects. When you charge cemeteries, move to **Vercel Pro** at $20/month per team member. ([plans](https://vercel.com/docs/plans/hobby))
- **Claude:** you pay per page read. With the default model (Claude Opus 5.5), a ledger page costs roughly 5–12 cents (estimated, not yet measured on real pages). A 300-page burial book would cost roughly $15–35. To use a cheaper model, set `CLAUDE_MODEL=claude-sonnet-5-5` in your environment variables (test its accuracy on your own pages first). ([pricing](https://platform.claude.com/docs/en/about-claude/pricing))

Photos are shrunk on the phone before uploading (to about 0.3–1 MB each), so 1 GB holds roughly 1,500–3,000 photos.

---

## Adding Stripe payments later

The spot for payments is ready. See `src/lib/payments.ts` for step-by-step notes. In short: install Stripe, create a checkout for a plot's price, add a webhook that marks the plot *sold* when payment succeeds, and turn on `PAYMENTS_ENABLED`. A **Buy online** button then appears for available plots on the public page. For many cemeteries, use **Stripe Connect** so each cemetery is paid directly.

---

## Where things are (for a developer)

```
supabase/migrations/          Database tables, security rules, photo storage
scripts/seed.ts               Demo cemetery ("npm run seed")
src/proxy.ts                  Keeps logins fresh; protects /app pages
src/lib/ai.ts                 Claude ledger reading (structured output)
src/lib/cemetery.ts           "Who is logged in and which cemetery"
src/lib/export.ts             CSV building
src/lib/payments.ts           Stripe placeholder
src/app/app/...               Staff screens (ledger, records, map, inquiries, settings)
src/app/app/actions.ts        Everything staff can change (approve, edit plots, add staff…)
src/app/api/ledger/[id]/read  Sends a page photo to Claude, saves drafts
src/app/api/export/...        CSV downloads and the full-backup zip
src/app/c/[slug]/             Public page for each cemetery
```

Useful commands: `npm run dev` (run locally), `npm run build` (check everything compiles), `npm run lint`, `npm run typecheck`, `npm run seed`.

### Security notes

- Staff data access goes through the logged-in user's session, and the database's row level security rules limit every table and the photo storage to the user's own cemetery.
- The secret (service role) key is only used on the server: on the public page (which selects safe fields only), for saving public inquiries, and when an admin adds staff.
- The inquiry form has a hidden "honeypot" field against basic spam bots. If spam becomes a problem, add a CAPTCHA such as Cloudflare Turnstile.
