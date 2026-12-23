# Nile: Road to ₦10M

A private, single-user sales tracker built with React, TypeScript and Vite. Sales and challenge settings sync between devices through a private Vercel Blob store. The browser also keeps a local offline copy. Vercel Authentication protects the deployment and its API. The app has no analytics, payment integration, external font requests or bank-alert reader.

## Requirements

- Node.js 20.19+ or 22.12+
- npm 10+

## Run locally

```sh
npm install
npm run dev
```

Open the local URL printed by Vite. The first challenge defaults to January 1 through December 31 of the current Africa/Lagos calendar year. Set the dates from the dashboard to choose a different period. Plain Vite development uses the local browser copy; API sync runs on Vercel. To test the API locally, install the Vercel CLI, link this checkout to the `nilestreak` project, pull its environment, then run `vercel dev`:

```sh
npm install -g vercel
vercel link
vercel env pull .env.local
vercel dev
```

Keep `.env.local` private; it contains the Blob access token.

## Checks and production build

```sh
npm test
npm run build
npm run preview
```

The tests cover challenge-period filtering, multiple same-day payments, daily pace including today, open-day streak boundaries, completed missed days, goal caps, local storage round trips and cross-device merge/delete behavior.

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

## Cross-device sync

The Vercel project uses a private Blob store in London. Phone and laptop must sign in to the same Vercel account with access to the project. Nile syncs updates on save, when the page regains focus and every 10 seconds while open. A local copy remains available if the network drops, and it syncs again when the connection returns.

## Install as an app

Serve the production build over HTTPS (Vercel does this automatically). Open the URL in a supported browser and choose **Install app** / **Add to Home Screen**. The service worker caches the app shell so it can open offline; changes made offline stay in the browser until sync reconnects.

## Back up and move devices

- Use the download arrow in the header to save a JSON backup of all sales, challenge dates and milestone state.
- To restore, use the upload arrow and choose a previously downloaded JSON backup. After confirmation it replaces the data in this browser.
- Use the CSV icon or the **Export CSV** button in sales history to export challenge-period payments for spreadsheets.
- Backups are local downloads. Importing and exporting do not send data anywhere.

Keep a JSON backup as an extra recovery copy. Vercel Blob stores sales as a single private JSON document and incurs normal Vercel Blob usage under the project account.
