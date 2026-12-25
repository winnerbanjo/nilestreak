# Nile: Road to ₦10M

Nile tracks sales challenge progress, expenses and business cash flow. It is built with React, TypeScript, Vite and Vercel Functions. Browser storage provides an offline copy. When deployed, records sync to a private Vercel Blob path scoped to the signed-in Vercel identity. Nile has no bank integration, payment processing or analytics.

## Requirements

- Node.js 20.19+ or 22.12+
- npm 10+

## Run locally

```sh
npm install
npm run dev
```

Open the local URL printed by Vite. Plain Vite development uses browser storage only. The API and cross-device sync can be tested with Vercel CLI after the project is linked and environment variables are configured.

```sh
npm install -g vercel
vercel link
vercel env pull .env.local
vercel dev
```

Keep `.env.local` private. It contains server credentials.

## Configure Vercel sign-in and storage

1. Create a **Sign in with Vercel** OAuth application in the Vercel dashboard.
2. Set the production callback URL to `https://nilestreak.vercel.app/api/auth/callback`. For `vercel dev`, also register `http://localhost:3000/api/auth/callback` and use that URL for the local `VERCEL_APP_REDIRECT_URI` value.
3. In the `nilestreak` Vercel project, set these environment variables for Production. Preview environments need their own registered callback URL before OAuth can be enabled there.

   - `VERCEL_APP_CLIENT_ID` to the OAuth application client ID
   - `VERCEL_APP_CLIENT_SECRET` to its client secret
   - `VERCEL_APP_REDIRECT_URI` to the exact callback URL for that deployment environment
   - `BLOB_READ_WRITE_TOKEN` to the private Blob store token

4. Redeploy after setting the variables. Users sign in with the same Vercel identity on each device. Each identity gets a separate private Blob object. The previous shared legacy object is left untouched by the per-user API.

## Checks and production build

```sh
npm test
npm run build
npm run preview
```

Tests cover challenge dates and streaks, income classification, kobo precision, finance totals, date ranges and storage merges. `npm run build` type-checks and produces the installable PWA.

## Deploy to Vercel

1. Push this repository to GitHub and import it into Vercel, or keep using the existing `nilestreak` project.
2. Use the checked-in Vite settings, with build command `npm run build` and output directory `dist`.
3. Set the Node.js version to 20.19+ or 22.12+.
4. Configure the sign-in and Blob environment variables above, then deploy.

You can also deploy with the Vercel CLI.

```sh
npm install -g vercel
vercel
vercel --prod
```

## Data and recovery

- Sales, expenses, challenge dates, categories and budget are saved in browser storage and synced to private Blob after sign-in.
- Existing browser data is adopted by the first signed-in identity on that browser. Subsequent identities use separate browser storage keys.
- JSON backup export includes all Nile records. Import merges backup records and settings with current data. It does not replace the current dataset.
- Expense CSV export follows the active expense filters. Cash flow CSV export follows the selected Overview period. Sales CSV export includes the challenge period.
- Amounts are stored as integer kobo to avoid floating-point currency errors.

## Install as an app

Deploy over HTTPS, then choose **Install app** or **Add to Home Screen** in a supported browser. The PWA caches its shell for offline opening. Offline changes remain in the browser and sync after connectivity returns.
