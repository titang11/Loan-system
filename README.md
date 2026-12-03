# Loan Ledger — Personal Loan Tracker

A static, single-administrator personal lending tracker for Botswana Pula (BWP).

## Publish with GitHub Pages
1. Upload `index.html`, `styles.css`, and `app.js` to the root of this repository.
2. Open **Settings → Pages** in GitHub.
3. Under **Build and deployment**, choose **Deploy from a branch**.
4. Select branch `main`, folder `/ (root)`, then Save.
5. Wait for GitHub Pages to publish the site.

## Included
- Borrower profiles
- Loans with unique loan IDs and original issue dates
- 30% initial interest on original principal
- 30% recurring compound interest every 30 days on the full outstanding balance, including unpaid interest
- Partial/full repayments, allocated interest-first then principal
- Top-ups logged separately while retaining the original loan ID and issue date
- Expenses, dashboard, reports, JSON backup and restore

## Important calculation policy
The implementation applies an initial 30% charge to the original principal at loan creation. At every completed 30-day interval measured from the original issue date, it adds 30% of the full outstanding balance (principal plus unpaid interest), so unpaid interest compounds. Top-ups are added on their recorded dates and carry their own 30% initial charge. Future cycle charges compound on the resulting outstanding balance. Repayments are allocated to accrued interest first, then principal. For events recorded on the same date, the recurring cycle is applied first, then top-ups, then repayments. Confirm this calculation and event ordering match the written lending agreements and applicable requirements before relying on it.

## Data and security limitations
This is a browser-only prototype. Records are stored in the browser's `localStorage`, not in GitHub or a database. They do not automatically sync across devices. Export backups regularly. The PIN is a convenience lock only; it is stored locally and is not secure authentication. Anyone with browser developer tools or access to the device/browser profile may bypass it or access the data. Do not store sensitive borrower information or rely on this for regulated production lending. A production version needs a secured backend, administrator authentication, database backups, audit logs, and server-side calculation/authorization.

## Currency
All amounts are displayed in Botswana Pula (P).
