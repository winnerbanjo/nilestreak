# Nile: Road to ₦10M

A private, single-user sales tracker built with React, TypeScript and Vite. Sales and challenge settings stay in this browser's local storage; the app has no application backend, analytics, payment integration, external font requests or bank-alert reader.

## Requirements

- Node.js 20.19+ or 22.12+
- npm 10+

## Run locally

```sh
npm install
npm run dev
```

Open the local URL printed by Vite. The first challenge defaults to January 1 through December 31 of the current Africa/Lagos calendar year. Set the dates from the dashboard to choose a different period.

## Checks and production build

```sh
npm test
npm run build
npm run preview
```

The tests cover challenge-period filtering, multiple same-day payments, daily pace including today, open-day streak boundaries, completed missed days, goal caps and local storage round trips.

## Deploy to Vercel

1. Push this project to a Git repository.
2. In Vercel, choose **Add New → Project** and import that repository.
3. Vercel detects Vite. Use the checked-in settings: build command `npm run build`, output directory `dist`.
4. Select Node.js 20.19+ (or 22.12+) in project settings, then deploy. Each later push to the production branch redeploys automatically.

You can also deploy from the Vercel CLI:

```sh
npm install -g vercel
vercel
vercel --prod
```

## Install as an app

Serve the production build over HTTPS (Vercel does this automatically). Open the URL in a supported browser and choose **Install app** / **Add to Home Screen**. The service worker caches the app shell so it can open offline; the same browser profile is still needed to access its local sales.

## Back up and move devices

- Use the download arrow in the header to save a JSON backup of all sales, challenge dates and milestone state.
- To restore, use the upload arrow and choose a previously downloaded JSON backup. After confirmation it replaces the data in this browser.
- Use the CSV icon or the **Export CSV** button in sales history to export challenge-period payments for spreadsheets.
- Backups are local downloads. Importing and exporting do not send data anywhere.

Clearing site data or changing browser profiles/devices removes access to the local copy, so keep a JSON backup somewhere safe.
