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
- 30% recurring interest every 30 days on outstanding principal
- Simple interest (no interest-on-interest)
- Partial/full repayments, allocated interest-first then principal
- Top-ups logged separately while retaining the original loan ID and issue date
- Expenses, dashboard, reports, JSON backup and restore

## Important calculation policy
The current implementation applies the initial 30% charge at loan creation and each top-up. It then applies another 30% of the principal outstanding at each completed 30-day interval measured from the original loan issue date. Top-ups are added on their recorded dates and carry their own 30% initial charge. Repayments are allocated to interest due first and principal second. Unpaid interest is not compounded. This is a specific interpretation of the requested rules; confirm it matches the written agreements before relying on it.

## Data and security limitations
This is a browser-only prototype. Records are stored in the browser's `localStorage`, not in GitHub or a database. They do not automatically sync across devices. Export backups regularly. The PIN is a convenience lock only; it is stored locally and is not secure authentication. Anyone with browser developer tools or access to the device/browser profile may bypass it or access the data. Do not store sensitive borrower information or rely on this for regulated production lending. A production version needs a secured backend, administrator authentication, database backups, audit logs, and server-side calculation/authorization.

## Currency
All amounts are displayed in Botswana Pula (P).
