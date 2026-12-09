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
4. Run `supabase/lockdown.sql` in the SQL editor. This removes anonymous access and limits every table to
   the first account created in the project (yours). There is no email to edit.

Until step 4 the tables are open to anyone holding the anon key (which is in the bundle).

## Deploy to Netlify

Connect the repo. `netlify.toml` already sets the build command, publish directory and SPA redirect.

## Theme and look

"Obsidian Volt": near-black with acid-lime and violet accents in dark mode (the default), deep violet on off-white in
light mode. The sun/moon button on Home and the login screen switches; the choice is remembered per device. All
colours live in the CSS variables at the top of `src/styles.css` (`data-theme` selects the set).

- **Background:** a dot grid with a spotlight that follows your pointer or finger, over two slow glows. The glow
  colour is the "mood": calm when little is due, amber when a quarter or more of the month's outflow is due within a
  week, crimson when half or more is (`Summary.mood`).
- **Cards:** tilt and a light sheen follow the pointer; on a phone, tap a card once to allow motion sensors (iOS asks)
  and it tilts with the gyroscope. Tap a card to flip it and see what is due next on the back.
- **Motion:** jelly tab highlight, drag-to-dismiss sheets with rubber-band resistance, odometer-style numbers.
  Everything respects the system "reduce motion" setting.
- **Haptics:** a short tap on keypad presses, tab switches, flips and payments. Android uses the Vibration API. iOS
  Safari has none, so a hidden switch control is toggled instead, which plays the system tick on iOS 17.4+ in a
  tap handler. That is a workaround and not guaranteed.
- **Icon:** `public/icon-512.png`, `icon-192.png`, `apple-touch-icon.png` and `favicon.ico` come from the Broke Book logo.

## Loans

The Loans tab is for bank loans with a fixed monthly EMI. You enter the bank, EMI amount, interest rate, tenure,
start date and due day. The loan amount is worked out from those unless you type it in. The app builds the whole
schedule: the first EMI is the first due day on or after the start date, and every EMI whose date has already
passed is counted as done, so "paid so far" is never typed by hand. Loans are stored with card EMIs in the
`emis` table (run `supabase/add-loans.sql` once to add the columns) and share auto-pay, the detail page and the
totals on Home and Insights.

## Auto-paid EMIs

Every instalment is marked paid automatically once its due date arrives (today counts). This runs whenever the
app loads or comes back to the foreground, so the app catches up as soon as you open it. When the last
instalment is paid the EMI closes itself. EMIs marked foreclosed are never touched. To record an early
payment or undo one, open the EMI, tap Edit EMI and use the Payments section. Instalments that are already due
cannot be un-paid.

## App lock (PIN)

The padlock button on Home sets a 4 or 6 digit PIN for the current device. The app then asks for it on every
open, after you have been away longer than the auto-lock time, and covers the screen when you switch apps.
The PIN is stored only on that device as a salted hash (nothing goes to Supabase). It stops someone using your
unlocked phone; the real protection for your data is still the Supabase login. After 3 wrong tries you wait 30
seconds, and after 5 the app signs you out and removes the PIN, so the account password is needed again.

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
