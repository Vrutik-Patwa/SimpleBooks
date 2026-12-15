# SimpleBooks

[![CI](https://github.com/Vrutik-Patwa/SimpleBooks/actions/workflows/ci.yml/badge.svg)](https://github.com/Vrutik-Patwa/SimpleBooks/actions/workflows/ci.yml)

Invoicing and bookkeeping for small Indian businesses. Make GST invoices with a UPI QR code, record payments, keep track of stock, see who owes you money and get a forecast of the coming months' sales. It's a React app that runs in your browser, in English or Hindi, and an ASP.NET Core backend is under way in [`server/`](server).

![Dashboard with the monthly sales chart, business insights and the sales forecast](docs/screenshots/dashboard.png)

## Try it

You need a current [Node.js](https://nodejs.org) LTS: 26, 24.15 or newer, or 22.22.2 or newer.

```bash
git clone https://github.com/Vrutik-Patwa/SimpleBooks.git
cd SimpleBooks/client
npm install
npm run dev
```

Open http://localhost:5173 and click **Guest admin** under the sign-in form. You're signed in to a sample shop, Shree Office Supplies, with six months of invoices, so every page has something to show.

- **Guest admin** can do everything.
- **Guest user** signs in as a staff member. Staff can add customers, products and invoices, but only an admin can edit or delete records, record payments, import CSV files or change the plan.

To start over, open **Profile** and choose **Reset demo data**.

## Features

### GST invoices

- Prices are entered before tax, and each line carries its product's GST rate and HSN code. The invoice splits the tax into CGST and SGST, or charges IGST when the customer is in another state, rounded to the paisa.
- Add your UPI ID on the Profile page and every invoice with money still due shows a QR code for that exact amount, which any UPI app can scan.
- The total is also written out in words, the Indian way: "Rupees Ten Thousand Thirty Only".
- Print an invoice or save it as a PDF. Only the invoice sheet is printed, always in light colours.
- Send a payment reminder on WhatsApp, with the invoice number, the amount due, the due date and your UPI ID filled in.
- Every invoice is Paid, Part paid, Pending or Overdue. Saving one takes the items out of stock, and editing or deleting it puts them back.

![A tax invoice with 18% GST, a UPI QR code for the balance, the amount in words and a part payment](docs/screenshots/invoice.png)

### Payments and statements

- Record full or part payments against an invoice, with the date, how it was paid (UPI, cash, bank transfer, cheque, card or other) and an optional reference. A payment can't be more than what is still due, and an admin can remove one entered by mistake.
- What is still due updates everywhere: on the invoice, in the invoice list, in customer balances, on the dashboard and in the home page's to-do list.
- Each customer has a statement with every invoice and payment in date order and a running balance. Download it as a PDF or send it on WhatsApp.
- Invoice CSV files have an "Amount paid" column, and invoices saved before part payments existed are converted when the app loads.

![A customer statement with payments by bank transfer, UPI, cash and cheque, and the balance due](docs/screenshots/statement.png)

### Dashboard and forecast

- A home page with today's to-do list: overdue invoices to chase, products to reorder and suppliers to pay.
- A chart of monthly sales built from your invoices, plus insights such as overdue money to collect, the biggest pending amount, the top product and what to restock.
- A sales forecast for this month and the next two, with a likely range. It fits a straight line through the last six full months, needs at least three, and never predicts less for this month than what is already billed.
- How many of each product to order so stock lasts the next 30 days without dropping below its low-stock alert.

![Insights, the sales forecast and the products to order](docs/screenshots/forecast.png)

### Customers, suppliers and stock

- Customer balances add up the opening balance and what is still due on each invoice. Supplier balances show what you owe.
- Products have a stock count, a low-stock alert level and a GST rate.
- Import and export customers, suppliers, products and invoices as CSV files that open in Excel. An import shows a preview first: rows with problems are left out and listed by row number, and nothing is saved until you confirm. Invoice files accept Indian dates such as 31/12/26.
- Download a backup of everything, restore it later, or reset to the sample data.

![The invoice list with totals, status filters including Part paid, and CSV import and export](docs/screenshots/invoices.png)

### English and Hindi

- Switch to हिन्दी from the sidebar, the phone menu or the top bar, and back to English the same way. The choice is remembered between visits.
- Everything the app says is translated: menus, forms and their error messages, the insights and the assistant, invoices and statements. Dates are written in Hindi, and amounts in words become "रुपये दस हज़ार तीस मात्र".
- The page's `lang` attribute follows the language, so screen readers pronounce Hindi correctly. CSV files keep English column names, so a file imports the same way in either language.

<img src="docs/screenshots/phone.png" alt="The home page in Hindi on a phone in dark mode, with today's to-do list" width="260">

### Accounts, plans and the rest

- Sign up and sign in with an email and password, reset a forgotten password, or continue with Google.
- Admin and staff roles, managed from the Profile page.
- A pricing page whose paid plans take payment through [Stripe Payment Links](https://stripe.com/payments/payment-links).
- A chat assistant that answers questions such as "Who owes me the most?" from your data.
- Dark mode that's remembered between visits, layouts for phones, and pages that only load when opened.

## Built with

- [React 18](https://react.dev), [React Router 6](https://reactrouter.com) and [Vite 5](https://vitejs.dev)
- [Tailwind CSS 3](https://tailwindcss.com), [NextUI](https://nextui.org), [Heroicons](https://heroicons.com) and [Framer Motion](https://www.framer.com/motion/)
- [Formik](https://formik.org) and [Yup](https://github.com/jquense/yup) for forms and validation
- [qrcode.react](https://github.com/zpao/qrcode.react) for the UPI QR code
- [Vitest](https://vitest.dev) and [Testing Library](https://testing-library.com) for tests, ESLint for linting and GitHub Actions for CI
- [ASP.NET Core](https://learn.microsoft.com/aspnet/core) on [.NET 10](https://dotnet.microsoft.com) for the server, tested with [xUnit](https://xunit.net)

## How it works

- **One data layer.** All business data sits behind a single React context, [`DataContext`](client/src/context/DataContext.jsx), which saves it in the browser's localStorage. Pages only call its functions (`saveInvoice`, `addPayment`, `importRecords` and so on), so a real API can replace localStorage there without rewriting the pages.
- **Roles are checked where data changes.** The context itself refuses edits a staff member isn't allowed to make, so hiding a button is not the only protection.
- **Business logic is plain JavaScript.** GST, payments, CSV import and export, the forecast and the insights live in [`client/src/utilities`](client/src/utilities) as functions with no React in them, which keeps them easy to test.
- **Translations without a library.** `t("Record payment")` looks up the English text in one Hindi dictionary, [`hi.js`](client/src/i18n/hi.js), and fills in placeholders such as `{amount}`. Switching language re-renders the whole app, so no screen keeps old text. A test reads every `t()` call in the source and fails when a translation is missing or no longer used.
- **Passwords are never stored.** Accounts keep only a salted PBKDF2 hash (SHA-256, 100,000 iterations), made with the browser's Web Crypto API.
- **CSV exports are safe to open.** Text that starts like a formula (`=`, `+`, `-` or `@`) gets a leading quote so Excel doesn't run it, and importing the file removes the quote again. Files start with a byte-order mark so Excel reads the ₹ sign correctly.

## Limitations

The app doesn't use the server yet, so:

- Data lives in one browser. It isn't shared between devices or people, and clearing the site's data deletes it (the backup download helps).
- Accounts and roles are checked in the browser, which a determined user can get around. A backend would need to enforce them.
- Stripe payments aren't verified by a server. The plan switches when Stripe sends the customer back, where a real setup would wait for a Stripe webhook.
- Payments made with the UPI QR code have to be recorded by hand. Nothing tells the app that the money arrived, which would need a payment gateway.
- "Forgot password" sets the new password straight away, because there's no email server to send a reset link.
- Without a Google client ID, and always for X and GitHub, the sign-in buttons open a stand-in window that asks for a name and email.
- The insights and the assistant follow fixed rules and keyword matching. Both have a marked place to call an AI model later.

## Configuration

Everything works without configuration. To use real Google sign-in or Stripe, copy [`client/.env.example`](client/.env.example) to `client/.env.local`, fill in the values it describes and restart `npm run dev`.

| Variable | What it does |
| --- | --- |
| `VITE_GOOGLE_CLIENT_ID` | Opens Google's real sign-in window |
| `VITE_STRIPE_PRO_MONTHLY`, `VITE_STRIPE_PRO_YEARLY`, `VITE_STRIPE_BUSINESS_MONTHLY`, `VITE_STRIPE_BUSINESS_YEARLY` | Payment Links for the paid plans. Stripe's test mode works. Plans without a link switch without a payment |
| `VITE_STRIPE_PORTAL` | Optional customer portal link, so subscribers can change or cancel their plan |

## Scripts

Run these in `client/`.

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts the development server at http://localhost:5173 |
| `npm test` | Runs the tests once |
| `npm run test:watch` | Runs the tests again whenever a file changes |
| `npm run lint` | Runs ESLint and fails on any warning |
| `npm run build` | Builds the production site into `dist/` |
| `npm run preview` | Serves the production build locally |

## Server

[`server/`](server) is an ASP.NET Core minimal API on .NET 10. It will take over saving the data from the browser, and for now it has a health check. To run it, install the [.NET 10 SDK](https://dotnet.microsoft.com/download/dotnet/10.0), then:

```bash
cd server
dotnet run --project SimpleBooks.Api
```

It listens on http://localhost:5080, and http://localhost:5080/api/health answers `Healthy`. While the client's dev server is running too, it passes requests for `/api` on to the server, so http://localhost:5173/api/health works as well. Run `dotnet test` in `server/` for the server's tests.

## Tests

[GitHub Actions](.github/workflows/ci.yml) runs the client's linter, tests and production build, and builds and tests the server, on every push and pull request.

The unit tests cover the logic where a mistake costs money or loses data:

- [`gst.test.js`](client/src/utilities/gst.test.js): CGST and SGST against IGST, splitting an odd paisa, rounding, quantities typed as text and products without a rate
- [`payments.test.js`](client/src/utilities/payments.test.js): adding up part payments to the paisa, moving invoices saved before part payments existed, and customer statements with a running balance
- [`amountInWords.test.js`](client/src/utilities/amountInWords.test.js): amounts in words in English and Hindi, grouped in lakhs and crores, with paise
- [`invoiceCsv.test.js`](client/src/utilities/invoiceCsv.test.js): grouping rows into invoices, recalculating totals, Indian date formats, rejecting a whole invoice when one of its rows is wrong, and exporting then importing again
- [`csv.test.js`](client/src/utilities/csv.test.js): quoted cells, Excel's byte-order mark, the formula guard, error messages with row numbers and round trips
- [`forecast.test.js`](client/src/utilities/forecast.test.js): the trend line, months before the first invoice, the already-billed floor, the likely range and how much of each product to order
- [`formatCurrency.test.js`](client/src/utilities/formatCurrency.test.js): Indian digit grouping, such as ₹12,34,567.50
- [`DataContext.test.js`](client/src/context/DataContext.test.js): when an invoice is paid, part paid, pending or overdue
- [`hi.test.js`](client/src/i18n/hi.test.js): every text the app shows has a Hindi translation with the same placeholders

The UI tests in [`client/src/test`](client/src/test) render the whole app with [Testing Library](https://testing-library.com) and use it the way a person would:

- [`signIn.test.jsx`](client/src/test/signIn.test.jsx): guest sign-in, required fields, signing up, a wrong password and a second account with the same email
- [`invoices.test.jsx`](client/src/test/invoices.test.jsx): the new invoice form's checks, GST and stock; recording part and full payments; staff seeing payments but not changing them
- [`language.test.jsx`](client/src/test/language.test.jsx): switching to Hindi and back, and no missing Hindi translation on any page or in the main dialogs

On the server, [`HealthTests.cs`](server/SimpleBooks.Api.Tests/HealthTests.cs) starts the API in memory and checks that the health check answers.

## Project structure

```text
client/                    The React app
  src/pages/               Public pages: home, features, pricing, sign in and sign up
  src/pages/LoggedIn/      Signed-in pages: dashboard, invoices, inventory, customers, suppliers, profile, pricing
  src/Components/          Forms, tables, modals and dashboard widgets
  src/context/             DataContext (business data, roles, saving) and the theme
  src/routes/              Route guards, layouts, accounts and sign-in
  src/utilities/           GST, payments, amounts in words, CSV, forecast, insights and Stripe, with their tests
  src/schemas/             Yup validation for the forms
  src/i18n/                The Hindi translations and t(), which picks the language
  src/test/                UI tests and their setup
server/                    The ASP.NET Core API
  SimpleBooks.Api/         The API: Program.cs, its settings and routes
  SimpleBooks.Api.Tests/   xUnit tests that run the API in memory
docs/screenshots/          Images used in this README
```

## Author

Made by [Vrutik Patwa](https://github.com/Vrutik-Patwa).
