# Broke Book

Mobile-first Angular 22 PWA for tracking credit-card EMIs and subscriptions. Hosted on Netlify, data in Supabase.

## Run locally

```
npm install
npm start        # http://localhost:4200
npm test
```

Without Supabase keys the app shows demo data (read-only).

## Connect Supabase

1. Create a project at supabase.com.
2. SQL editor: run `supabase/schema.sql`.
3. Put the project URL and anon key in `src/environments/environment.ts`.

## Login (single user)

1. Supabase > Authentication > Users > **Add user** > email + password, tick **Auto Confirm User**.
2. Supabase > Authentication > Sign In / Providers > turn **off** "Allow new users to sign up".
3. Run the app, sign in, and check you can see and save data.
4. Edit the email in `supabase/lockdown.sql` and run it in the SQL editor. This removes anonymous
   access and limits every table to that one email.

Until step 4 the tables are open to anyone holding the anon key (which is in the bundle).

## Deploy to Netlify

Connect the repo. `netlify.toml` already sets the build command, publish directory and SPA redirect.

## Card pictures and logos

- **Cards:** the app draws each card in its colours. To show a real picture instead, save the image as
  `public/cards/<id>.png` (landscape, about 800px wide). Ids already enabled: `axis-flipkart`, `axis-myzone`,
  `hdfc-regalia`, `hdfc-rupay-upi`, `one-metal`. For other cards, add the id to `CARD_IMAGES` in
  `src/app/core/catalog/cards.ts`. A missing file just falls back to the drawn card. Restart `npm start` after
  adding files. Use photos of your own card or images you have the right to use.
- **Service logos:** drop an official `public/logos/<key>.svg` and add the key to `LOGO_FILES` in
  `src/app/core/catalog/services.ts` to replace a monogram tile.

## Layout

- `src/app/core/finance`: EMI maths, schedules, renewal dates (integer paise, unit-tested)
- `src/app/core/data`: Supabase data store, derived summaries, demo data
- `src/app/features`: dashboard, emis, subscriptions, cards, analytics
- `src/app/shared`: ₹ formatting, animated counter

## Roadmap

Add/edit forms, EMI detail with schedule and mark-paid, calendar, foreclosure calculator, reminders, app lock.
