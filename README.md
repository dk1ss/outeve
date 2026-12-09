# outeve

**Discover your night.** A mobile app for finding club events in Vienna and buying tickets in a few taps.

Built solo in spring 2026 as a startup prototype: React Native (Expo), Supabase and Stripe. The project is no longer active; this repository is kept as a portfolio piece.

| Discover | Event page | Search & filter | Ticket |
|---|---|---|---|
| ![Discover](docs/screenshots/discover.jpg) | ![Event page](docs/screenshots/event.jpg) | ![Search and filter](docs/screenshots/filter.jpg) | ![Ticket with QR code](docs/screenshots/ticket.jpg) |

*Screenshots from the web build with demo data (fictional clubs and events). The live backend is no longer running.*

## What it does

- **Discover:** a Spotify-style feed with an auto-swiping carousel of featured events and horizontal rows (Most Saved, New, Tonight, This Week, 16+), each with a "See all" grid view.
- **Search and filter:** full-text search plus a bottom-sheet filter for date, genre (multi-select), minimum age, dress code and price.
- **Event pages:** image carousel, multiple dates per event, ticket tiers with live availability, a per-order quantity limit and a one-tap link to Apple/Google Maps.
- **Promo codes:** discount codes, and access codes that unlock hidden ticket tiers such as a guest list.
- **Checkout:** Stripe Checkout in an in-app browser. Once payment is confirmed, the app issues one ticket per person.
- **My Tickets:** tickets grouped by order and split into upcoming and past, each with its own scannable QR code.
- **Saved events:** a heart on every card, kept in sync across all screens through a shared React context.
- **Account:** email sign-up with branded confirmation emails, change name or password, and account deletion that anonymizes personal data while keeping transaction records.

## Tech stack

| Layer | Choice |
|---|---|
| App | React Native 0.81, Expo SDK 54, Expo Router (file-based routing), TypeScript |
| Backend | Supabase: Postgres with Row Level Security, Auth, Storage, Edge Functions (Deno) |
| Payments | Stripe Checkout, created server-side in an Edge Function |
| Email | Resend over custom SMTP, sending from a verified domain |
| UI | Custom dark theme (`lib/theme.ts`), Ionicons, `react-native-qrcode-svg` |

## Project structure

```
app/
  _layout.tsx            Root stack, auth listener, deep-link handling
  index.tsx              Landing screen
  login.tsx, register.tsx
  (tabs)/                Discover, Saved (events + tickets), Search, Profile
  event/[id].tsx         Event detail, ticket selection, promo codes
  category/[type].tsx    "See all" grid per discovery category
  checkout.tsx           Order creation and Stripe hand-off
  success.tsx            Payment confirmation and ticket issuing
components/              EventCard
lib/                     Supabase client, theme tokens, saved-events context, helpers
supabase/
  schema.sql             Tables, RLS policies, housekeeping function
  functions/create-checkout-session/   Stripe Edge Function
```

## Running it locally

1. `npm install`
2. Create a Supabase project and run `supabase/schema.sql` in the SQL editor. Add two public storage buckets, `event-images` and `event-videos`.
3. Copy `.env.example` to `.env` and fill in your Supabase URL and anon key.
4. Deploy the Edge Function and set its secrets: `STRIPE_SECRET_KEY` (a test key) and `APP_URL` (your app's deep-link base, for example `outeve://`).
5. Run `npx expo start` and open the app in Expo Go.

Pay with Stripe's test card `4242 4242 4242 4242`, any future expiry date and any CVC.

## Known limitations

This is a prototype, not production code. The main gaps:

- **Payment confirmation happens on the client.** After checkout the app polls the order status and issues tickets itself. A production version would confirm payment through a Stripe webhook on the server, so a client can't mark its own order as paid.
- **No promoter dashboard.** Events, ticket tiers and promo codes were entered directly in the database.
- **Ending events is a manual step.** `update_ended_events()` exists but isn't scheduled.
- **No automated tests.**

## What I learned

- Taking an idea to a working product with authentication, payments, storage and transactional email.
- Designing a relational schema with Row Level Security and keeping secrets out of the client (Stripe calls run only in an Edge Function).
- Handling the gaps between web and native in a single codebase, such as navigation stacks, `Alert` behaviour and deep links in Expo Go.
- The most important lesson wasn't technical. A two-sided marketplace lives or dies by getting the supply side (promoters) on board, and that has to be validated before the build, not after.

Developed with Claude as a coding partner: I defined the features, reviewed and tested every change on real devices, and debugged the integration between Expo, Supabase and Stripe.
