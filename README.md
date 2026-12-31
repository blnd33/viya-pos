<img src="public/img/logo.svg" alt="VIYA Institutes &amp; Vocational High Schools" width="300">

# VIYA POS

A point of sale for the VIYA cafeteria and market, in Arabic and English. Cash only, Iraqi dinar,
two shifts on one cash drawer.

- **Sell:** tap items or scan a barcode, tap the notes received, and see the change.
- **Cash drawer:** each shift starts and ends with a count of the notes. The cashier sees the result
  (correct, short or over) only after submitting.
- **Super admin:** live drawer, reports by day, month, year or date range, every shift, items,
  categories and users.

## Try it with sample data

Needs [Node.js](https://nodejs.org) 22.13 or newer.

```
npm install
npm run demo
```

Open http://localhost:3100. The terminal prints the sample users and password. Sample data lives in
`data/demo-3100` and is made again on every start.

## Put it online

Use a server whose disk is **persistent**, such as a VPS. On hosting that wipes files on each
deploy, the sales would be lost.

1. Copy `.env.example` to `.env` and set `DATA_DIR` and `ADMIN_PASSWORD`.
2. `npm ci --omit=dev`, then `npm start` under a process manager (systemd, pm2 or similar).
3. Put it behind HTTPS (Caddy, nginx, or the host's proxy). With `NODE_ENV=production`, sign-in
   works **only** over HTTPS. The app expects exactly one proxy in front of it.

Or with Docker:

```
docker build -t viya-pos .
docker run -d --restart unless-stopped -p 127.0.0.1:3000:3000 -v viya-pos-data:/data -e ADMIN_PASSWORD=choose-one viya-pos
```

If `ADMIN_PASSWORD` is empty, a random one is printed once in the log. Run only one copy of the app
per database.

### Back up every day

`npm run backup -- /path/to/another/disk` copies the database safely while the POS is in use.

### Forgotten admin password

On the server, run `npm run reset-password -- admin`. It prints a new password once.

## Install it as an app

The POS is a PWA, so it opens in its own window with the VIYA icon. It must be online with HTTPS.

- **Computer or Android (Chrome, Edge):** open the site and press **Install the app** on the sign-in
  page, or the install icon in the address bar.
- **iPhone or iPad:** open the site in Safari, then Share, then **Add to Home Screen**.

Updates arrive by themselves the next time the app is opened with internet. Without internet the app
still opens, but selling waits for the connection, so the drawer amount is always the true one.

## First steps for the admin

1. Sign in and add categories and items (**Items**).
2. Add the cashiers (**Users**). The same people can work shift 1 or shift 2.
3. A cashier signs in, picks the shift, counts the drawer and starts selling.

When you take cash to the safe, record it with **Take cash out**, so the next count still matches.

## For developers

`npm test` runs the tests. The rules and decisions are in [docs/design.md](docs/design.md).

| Path | What it does |
|---|---|
| `src/drawer.js` | Shifts, sales, cash movements and all cash rules |
| `src/reports.js` | Totals for any period, and shift details |
| `src/catalog.js`, `src/accounts.js` | Items and categories; users and sign-in |
| `src/app.js` | HTTP routes and permissions |
| `public/` | The screens: plain JavaScript modules, no build step |
