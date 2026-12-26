# Farmtech

An original agribusiness finance prototype inspired by the public service model of Avenews. Includes a responsive customer dashboard, public website, financing catalogue, requests, repayments, transaction search and CSV export, partners, and an administrator demo for reviewing applications. Demo transactions persist in browser localStorage.

## Run

`npm install`

`npm run dev`

`npm run build` creates a production frontend in `dist`.

The public website includes six trade sectors with filters, four detailed financing products, an interactive solution finder, application preparation guidance, a dashboard preview, three field notes, and expandable FAQs. Typography is increased while preserving the original dashboard card dimensions.

Run `npx playwright install chromium` once, then `npm run test:e2e` for responsive layout and website interaction checks. Tests compare dashboard dimensions against measurements captured before the typography changes.

Use the profile at the bottom of the sidebar to switch between customer and administrator demo workspaces. “Visit website” opens the marketing website. Submit a request as a customer, switch to administrator, then open Applications to approve it. Repayment actions simulate full settlement and restore the displayed available limit.

## Scope

This is a frontend prototype, not a production lending system. Demo role switching is not authentication or authorization. There is no server, document storage, credit scoring, payment processing, real disbursement, or real repayment. The support and application forms simulate submission. Do not enter sensitive documents or personal financial information.

Before operating: implement authenticated server sessions and enforced roles; database transactions and an immutable financial ledger; underwriting and product-specific eligibility, fees and term validation; KYC and document verification; payment-provider webhooks and reconciliation; audit trails and dual approval; notifications; privacy and security reviews; and the applicable licensing and compliance review. Product limits shown here are illustrative, not credit offers. The public homepage avoids claiming regulatory approval.

Reference: https://www.avenews-gt.com/agribusiness-financing-directory

Landscape photography from Unsplash; fonts loaded from Google Fonts. Both require network access.
