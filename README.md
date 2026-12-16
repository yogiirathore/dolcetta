# The Dolcetta – A Bake House, Pilani

Static website (index.html + img/ + js/) on Vercel, auto-deployed from `main`.

## Online payment (Razorpay)

Turns on by itself once these **Environment Variables** are set in Vercel (Project → Settings → Environment Variables), then redeploy:

| Name | Value |
|---|---|
| `RAZORPAY_KEY_ID` | Key Id from Razorpay Dashboard → Account & Settings → API Keys (`rzp_test_...` first, later `rzp_live_...`) |
| `RAZORPAY_KEY_SECRET` | Key Secret shown with it (never share it) |
| `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` | optional: order alert on Telegram |
| `RAZORPAY_WEBHOOK_SECRET` | optional: same secret typed in Razorpay → Webhooks (URL `https://YOUR-SITE/api/rzp/webhook`, event `order.paid`) |

Without keys the site keeps the direct UPI + WhatsApp checkout.

Flow: `/api/rzp/order` prices the cart from `lib/menu.js` (browser prices are never trusted) and creates a Razorpay order with the customer details in its notes → Razorpay Checkout popup → `/api/rzp/verify` checks the signature and that Razorpay reports the payment captured for the exact amount → customer sees "Order confirmed" and can send it on WhatsApp. Every paid order is also in the Razorpay dashboard with name, phone, items and address.

After any price change in `index.html`, run `npm run menu` so the server charges the same prices. `npm test` runs offline tests.

## My orders (customer tracking) and shop page

Needs order storage: Vercel → project → **Storage** → **Upstash Redis** (free) → Create → Connect to this project. Vercel adds `KV_REST_API_URL` / `KV_REST_API_TOKEN` (or `UPSTASH_REDIS_REST_*`) by itself.
Also add env var `ADMIN_KEY` (any long password). Redeploy.

- Customers: website → **My orders**: mobile number + order number (DLC-...) shows live status.
- Shop: open **/shop.html**, enter ADMIN_KEY, tap Confirmed / Preparing / Ready / Out for delivery / Delivered. Customers see it within a minute.

## Order emails (optional)
Every new order (WhatsApp orders and paid Razorpay orders) is emailed to the shop when these Vercel env vars are set:
- `RESEND_API_KEY` – from resend.com (free plan), after verifying thedolcetta.com there (DNS records in GoDaddy)
- `ORDER_EMAIL_TO` – where the emails go, comma separated
- `ORDER_EMAIL_FROM` – optional, default `The Dolcetta Orders <orders@thedolcetta.com>`
`/api/health` shows `orderEmail: set` once configured.

## Customer updates
Checkout has an optional email field. When `RESEND_API_KEY` is set, the customer gets an email when the order is placed/paid and on every status change in shop.html. shop.html also opens WhatsApp with a ready update message for the customer on each status change (tick box at the top; free, staff presses Send).

## Shop CRM (thedolcetta.com/crm)
Login with username + password from the Vercel env var `CRM_USERS`, e.g. `owner:SomeStrongPass,staff:OtherPass` (comma separated). Redeploy after changing. Sessions last 30 days; changing a password logs that person out. `/shop.html` redirects here.
Shows sales summary, all orders (search, status/date/source filters), order details with status buttons (customer email + WhatsApp update), staff notes, customers with order history, and party hall / event stall enquiries.

### Kitchen board and thermal printing
CRM tab "Kitchen board" (default on PC): New / Confirmed-preparing / Ready-out columns, one tap moves an order to the next step. Every order has Print KOT / Print bill (58 or 80 mm, chosen in Settings). Settings → Auto-print KOT prints each new order when it arrives (keep the CRM open on the shop PC). For printing without the print dialog, start Chrome with `--kiosk-printing` and set the thermal printer as default.
