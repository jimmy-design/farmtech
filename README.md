# Farmtech

React/Vite agribusiness financing website and workspace, with a Supabase backend integration. The existing cards and responsive layout are preserved.

## Run locally

Use Node 22 LTS or newer, then:

```sh
npm install
npm run dev
```

With no Supabase environment variables, the development server opens the isolated browser demo. Demo data stays in localStorage and is never imported into Supabase. Set `VITE_ENABLE_DEMO=false` to disable the demo locally. Production builds never enable the demo; without Supabase configuration, the public website remains available but workspace sign-in reports that setup is incomplete.

## Connect a fresh Supabase project

The repository is prepared for a fresh project. It does not provision a hosted project automatically, and committing these files does not apply the migration.

1. Create a new project named **Farmtech** in your Supabase organization. Choose an appropriate region and keep the database password private. Do not reset an existing populated database.
2. In its SQL editor, run [the initial migration](supabase/migrations/202612270001_farmtech.sql). It creates the application tables, row policies, database functions, private document bucket, and the four financing products. No demo users, applications, credit balances, or payment records are inserted.
3. Copy `.env.example` to `.env.local` and set the project URL and **publishable** key from the project's API settings:

   ```dotenv
   VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
   VITE_SUPABASE_PUBLISHABLE_KEY=YOUR_PUBLISHABLE_KEY
   VITE_ENABLE_DEMO=false
   ```

   These Vite variables are public browser configuration. Never put a service-role key, secret API key, access token, or database password in them. `.env.local` is ignored by Git.

4. In **Authentication → URL Configuration**, set the Site URL to your deployed website and allow `http://localhost:5173` while developing. Allow the deployed origin for confirmation and password-reset redirects. Enable email/password authentication, email confirmations, and a minimum password length of 8. Configure SMTP before sending production account emails.
5. Restart `npm run dev`, open **Members login**, and create an account. Confirm its email, then sign in. A profile and business with **zero approved credit** are created automatically. No demo role switch is shown in connected mode.
6. To set up the first administrator, register and confirm that account first. Replace the email in [bootstrap-admin.sql](supabase/bootstrap-admin.sql), then run it in the SQL editor. Reopen the workspace to load its admin role. Customers cannot promote themselves; signup metadata cannot assign a role.
7. Run `npm run db:check` to check the hosted API/catalogue connection without printing keys.

If using the Supabase CLI instead of the SQL editor, authenticate locally, run `npx supabase link --project-ref YOUR_PROJECT_REF`, review `npx supabase db push --dry-run`, then run `npx supabase db push`. Apply the migration once using one method. The included `supabase/config.toml` also supports a local Supabase stack when Docker is available.

Production builds load the checked-in `.env.production`, which contains this project's public URL and browser-safe publishable key. A fresh checkout can build a connected site without `.env.local` or additional hosting settings. Private environment files remain ignored. To target another project, override both public variables in the hosting platform **before building**; Vite embeds them at build time. Changing only runtime variables on an already-built static site does not reconnect it. Never add secret/service-role keys or database passwords to `.env.production`.

## Data and access

| Table | Purpose |
| --- | --- |
| `profiles` | Account name and server-controlled customer/admin role |
| `businesses` | Owner, contact/trading details, verification, approved credit limit |
| `products` | Financing catalogue and product amount ceilings |
| `applications` | Financing requests, full submitted details, review decisions |
| `facilities` | Approved principal, outstanding principal, due date, status |
| `repayments` | Submitted payment references and confirmation status |
| `transactions` | Append-only facility openings and confirmed repayments |
| `partners` | Suppliers/buyers associated with a business |
| `support_tickets` | Customer questions and administrator responses |
| `notifications` | Per-account updates and read status |
| `documents` | Private business document metadata |
| `audit_events` | Application, credit, repayment, and support review history |

Row Level Security protects every application table. Customers can read their own business records; administrators can read businesses and review requests. Notifications remain private to the recipient. Public visitors can read active products only. Writes to roles, credit limits, facilities, transactions, and approval statuses are not exposed as direct browser table updates.

Mutations use database functions with explicit authorization. Financial functions lock the business before changing facilities or balances, validate limits and outstanding amounts, reject duplicate reviews/references, and append transaction/audit records in the same database transaction. Ordinary client sessions cannot edit or delete transaction history.

Documents accept PDF, JPG, or PNG up to 10 MB in the private `business-documents` bucket. Storage paths start with the uploader's user ID. Customers can access only their own uploads; administrators can inspect business documents. Download links expire after 60 seconds.

## Connected workflow

1. A customer creates an account, completes a financing application, and optionally uploads business records through **Settings**.
2. An administrator opens **Businesses**, reviews verification, and sets an approved credit limit.
3. Under **Applications**, the administrator reviews submitted details/documents and approves or rejects the request. Approval checks the selected product ceiling and available business credit. A facility opening is recorded; this does **not** move money.
4. The customer sees the facility and its outstanding balance. **Transactions** displays recorded facility openings and confirmed repayments.
5. After paying through an external channel, the customer submits the amount and payment reference under **Repayments**. The balance stays unchanged while confirmation is pending.
6. The administrator verifies receipt externally, then confirms or rejects the repayment. Only a confirmed repayment reduces outstanding principal and restores credit. Partial repayments are supported.
7. Customers send support requests through **Help & support**. Administrators see the support queue there and can respond. Updates appear in the customer's notifications.
8. The website's **Meet buyers and sellers** menu opens the standalone `/buyers-and-sellers` page. Visitors choose **Find buyers** or **Find sellers**, sign in, and share their products, location, quantity, and contact details. These requests are saved as support tickets for administrator follow-up. No private business directory is exposed. In the isolated demo, introduction requests stay in browser localStorage. The page supports direct links, refresh, and browser back/forward navigation. `vercel.json` routes direct requests for this page to the React app; other static hosts should configure an equivalent SPA fallback for this path.

## Verification

```sh
npx playwright install chromium
npm run build
npm run test:db
npm run test:integration
npm run test:production
npm run test:e2e
```

`test:db` executes the actual migration against embedded PostgreSQL (PGlite), with test stubs for Supabase-owned Auth/Storage schemas. It checks role escalation, customer isolation, limits, approvals, duplicate payments, balance changes, transaction immutability, support, and private documents. It does not replace testing a deployed Supabase project.

`test:integration` starts an isolated configured app on port 5174 and mocks Supabase HTTP responses to check sign-in, role-dependent screens, saved requests/reviews, sign-out, and error states. It does not use a hosted database.

`test:production` builds with only the committed production configuration, excluding local/private environment files, then verifies that browser sign-in reaches the configured Supabase endpoint using a mocked authentication response. It does not create accounts or send emails.

`test:e2e` checks the original isolated demo on port 5173, including card dimensions and responsive website interactions. Run it with no Supabase variables; stop any connected development server using that port first.

## Remaining external integrations

This backend records financing and repayment workflows, but it is not a payment processor. Bank/M-PESA collection, disbursement, provider webhooks, reconciliation, interest/fee accounting, amortization, automated underwriting, and identity-verification providers are not connected. Product ceilings are illustrative until configured for an approved lending operation. The transaction table records principal activity, not a complete accounting general ledger.

The banner uses the user-supplied market photo stored locally in `public/images/market-vendor.png`. Other photography is loaded from Unsplash. The UI uses system fonts and Lucide outline icons.
