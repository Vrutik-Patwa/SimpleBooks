# SimpleBooks

[![CI](https://github.com/Vrutik-Patwa/SimpleBooks/actions/workflows/ci.yml/badge.svg)](https://github.com/Vrutik-Patwa/SimpleBooks/actions/workflows/ci.yml)

Invoicing and bookkeeping for small Indian businesses. Make GST invoices with a UPI QR code, record payments, keep track of stock, see who owes you money and get a forecast of the coming months' sales. It's a React app with an ASP.NET Core and PostgreSQL server, in English or Hindi.

![Dashboard with the monthly sales chart, business insights and the sales forecast](docs/screenshots/dashboard.png)

## Try it

You need:

- a current [Node.js](https://nodejs.org) LTS: 26, 24.15 or newer, or 22.22.2 or newer
- the [.NET 10 SDK](https://dotnet.microsoft.com/download/dotnet/10.0)
- PostgreSQL 17 on localhost:5432 with the user `postgres` and the password `postgres`, for example from `docker run -p 5432:5432 -e POSTGRES_PASSWORD=postgres postgres:17`

Start the server in one terminal:

```bash
git clone https://github.com/Vrutik-Patwa/SimpleBooks.git
cd SimpleBooks/server
dotnet run --project SimpleBooks.Api
```

And the app in another:

```bash
cd SimpleBooks/client
npm install
npm run dev
```

Open http://localhost:5173 and click **Guest admin** under the sign-in form. You get your own copy of a sample shop, Shree Office Supplies, with six months of invoices, so every page has something to show. Guest copies are deleted after a day.

- **Guest admin** can do everything.
- **Guest user** signs in as a staff member. Staff can add customers, products and invoices, but only an admin can edit or delete records, record payments, import CSV files or change the plan.

To start over, open **Profile** and choose **Reset demo data**.

To use it for your own business, choose **Sign up** and give your company's name. You become its admin, and add your staff from **Profile**: give someone a password, or send them an invite link so they choose their own. Until an email service is set up, the emails the app sends, such as invites and password resets, are saved as web pages in `server/SimpleBooks.Api/outbox`, where you can open their links.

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
- Invoice CSV files have an "Amount paid" column, and invoices saved before part payments existed are converted when they're uploaded.

![A customer statement with payments by bank transfer, UPI, cash and cheque, and the balance due](docs/screenshots/statement.png)

### Dashboard and forecast

- A home page with today's to-do list: overdue invoices to chase, products to reorder and suppliers to pay.
- A chart of monthly sales built from your invoices, plus insights that Gemini writes from your figures: overdue money to collect, the biggest pending amounts, what's selling and what to restock.
- A sales forecast for this month and the next two, with a likely range. It fits a straight line through the last six full months, needs at least three, and never predicts less for this month than what is already billed.
- How many of each product to order so stock lasts the next 30 days without dropping below its low-stock alert.

![Insights, the sales forecast and the products to order](docs/screenshots/forecast.png)

### Customers, suppliers and stock

- Customer balances add up the opening balance and what is still due on each invoice. Supplier balances show what you owe.
- Products have a stock count, a low-stock alert level and a GST rate.
- Import and export customers, suppliers, products and invoices as CSV files that open in Excel. An import shows a preview first: rows with problems are left out and listed by row number, and nothing is saved until you confirm. Invoice files accept Indian dates such as 31/12/26.
- Download a backup of everything and restore it later, or upload what an older version of SimpleBooks saved in your browser. Guests can reset their copy to the sample data.

![The invoice list with totals, status filters including Part paid, and CSV import and export](docs/screenshots/invoices.png)

### English and Hindi

- Switch to हिन्दी from the sidebar, the phone menu or the top bar, and back to English the same way. The choice is remembered between visits.
- Everything the app says is translated: menus, forms and their error messages, the insights and the assistant, invoices and statements, and the emails it sends. Dates are written in Hindi, and amounts in words become "रुपये दस हज़ार तीस मात्र".
- The page's `lang` attribute follows the language, so screen readers pronounce Hindi correctly. CSV files keep English column names, so a file imports the same way in either language.

<img src="docs/screenshots/phone.png" alt="The home page in Hindi on a phone in dark mode, with today's to-do list" width="260">

### Accounts, plans and the rest

- Sign up with your company's name to become its admin, with an email and password or with Google, X or GitHub. Or look around as a guest.
- Admins add their staff on the Profile page. Give someone a password, or send them an invite link so they choose their own. The link is emailed to them, and can be copied or sent on WhatsApp too. It works once, for 7 days.
- Forgot your password? The sign-in page emails a link to choose a new one, which works once, within 2 hours.
- Admin and staff roles, changed on the Profile page and enforced by the server.
- A pricing page whose paid plans are bought through [Stripe Checkout](https://stripe.com/payments/checkout). A plan starts only once Stripe confirms the payment to the server, and Stripe's billing page changes or cancels it.
- A chat assistant, powered by Gemini, that answers questions such as "Who owes me the most?" or "How did sales this month compare with last month?" from your figures, in English or Hindi, and understands follow-up questions.
- Dark mode that's remembered between visits, layouts for phones, and pages that only load when opened.

## Built with

- [React 18](https://react.dev), [React Router 6](https://reactrouter.com) and [Vite 5](https://vitejs.dev)
- [Tailwind CSS 3](https://tailwindcss.com), [NextUI](https://nextui.org), [Heroicons](https://heroicons.com) and [Framer Motion](https://www.framer.com/motion/)
- [Formik](https://formik.org) and [Yup](https://github.com/jquense/yup) for forms and validation
- [qrcode.react](https://github.com/zpao/qrcode.react) for the UPI QR code
- [MailKit](https://github.com/jstedfast/MailKit) for sending emails
- [Gemini](https://ai.google.dev) for the assistant and the insights
- [Vitest](https://vitest.dev) and [Testing Library](https://testing-library.com) for tests, ESLint for linting and GitHub Actions for CI
- [ASP.NET Core](https://learn.microsoft.com/aspnet/core) on [.NET 10](https://dotnet.microsoft.com) for the server, with [ASP.NET Core Identity](https://learn.microsoft.com/aspnet/core/security/authentication/identity), [Entity Framework Core](https://learn.microsoft.com/ef/core) and [PostgreSQL](https://www.postgresql.org), tested with [xUnit](https://xunit.net)

## How it works

- **One data layer.** All business data sits behind a single React context, [`DataContext`](client/src/context/DataContext.jsx), which loads it from the server and makes every change there first. Pages only call its functions (`saveInvoice`, `addPayment`, `importRecords` and so on), so they hardly changed when the server took over from the browser's storage. [`client/src/api`](client/src/api) turns the server's records into the shapes the pages use.
- **The server decides who can do what.** It checks the signed-in user's role on every change and keeps each business's data apart. The app hides buttons people can't use, but that's for convenience, not protection.
- **Gemini puts figures into words.** The server works out every amount for the assistant and the insights from the database, for the signed-in company only, and Gemini picks from them instead of doing sums. So its answers agree with the rest of the app, and the API key never reaches the browser.
- **Business logic is plain JavaScript.** GST, payments, CSV import and export, the forecast and the insights live in [`client/src/utilities`](client/src/utilities) as functions with no React in them, which keeps them easy to test.
- **Translations without a library.** `t("Record payment")` looks up the English text in one Hindi dictionary, [`hi.js`](client/src/i18n/hi.js), and fills in placeholders such as `{amount}`. Switching language re-renders the whole app, so no screen keeps old text. A test reads every `t()` call in the source and fails when a translation is missing or no longer used.
- **Passwords stay on the server.** ASP.NET Core Identity hashes them, and the sign-in cookie can't be read by scripts on the page.
- **CSV exports are safe to open.** Text that starts like a formula (`=`, `+`, `-` or `@`) gets a leading quote so Excel doesn't run it, and importing the file removes the quote again. Files start with a byte-order mark so Excel reads the ₹ sign correctly.

## Limitations

- Signing up doesn't check that the email address is yours. With a mistyped address, whoever owns it could reset the password.
- Google, X and GitHub only sign in accounts that were made with them. Staff, who join with an invite link, and anyone who signed up with an email, use their password.
- Stripe is [invite-only for businesses in India](https://support.stripe.com/questions/stripe-accounts-are-invite-only-in-india). Without a Stripe account, a live server offers the Free plan only.
- Payments made with the UPI QR code have to be recorded by hand. Nothing tells the app that the money arrived, which would need a payment gateway.
- Without a Gemini key, or once a company's AI answers for the day are used up, the assistant and the insights fall back to fixed rules and keyword matching.
- On Gemini's free tier, Google can use what's sent to it to improve its products, and that includes customers' names and amounts. For real businesses, use a key from a Google Cloud project with billing turned on.
- The day's AI answers and the hourly email limits are counted in memory, so they start again when the server restarts.

## Configuration

Everything works without configuration. The server's settings are in [Server](#server), and [Deploying to Render](#deploying-to-render) puts it online.

### Taking payments with Stripe

Paid plans are bought through Stripe Checkout, which the server opens for the signed-in business. A plan changes only when Stripe's signed webhook says a subscription changed, and the server then asks Stripe for the subscription itself, so the plan always matches what Stripe has. Until Stripe is set up, a guest's sample shop and development switch plans without a payment, and a live server offers the Free plan only.

1. In the [Stripe Dashboard](https://dashboard.stripe.com), where test mode is fine to start, add a product for Pro and one for Business. Give each a monthly and a yearly recurring price in rupees, matching [`plans.js`](client/src/utilities/plans.js).
2. Add a webhook endpoint at `https://<your app>/api/billing/webhook` for the events `checkout.session.completed`, `customer.subscription.updated` and `customer.subscription.deleted`.
3. In the customer portal settings, allow cancelling, and switching between your prices if people should change plans there.
4. Give the server the secret key, the webhook's signing secret and the four price ids:

```bash
cd server
dotnet user-secrets set "Stripe:SecretKey" "sk_test_..." --project SimpleBooks.Api
dotnet user-secrets set "Stripe:WebhookSecret" "whsec_..." --project SimpleBooks.Api
dotnet user-secrets set "Stripe:Prices:pro:monthly" "price_..." --project SimpleBooks.Api
```

Set `pro:yearly`, `business:monthly` and `business:yearly` the same way.

- To get webhooks on your computer, run the [Stripe CLI](https://docs.stripe.com/stripe-cli) with `stripe listen --forward-to localhost:5080/api/billing/webhook`, and use the signing secret it prints.
- On a live server, set them as environment variables such as `Stripe__SecretKey` and `Stripe__Prices__pro__monthly`.
- Stripe handles India's rules for recurring payments, such as the notice before each charge, on its subscriptions.

### Sending emails

Invite links and password resets go out through SMTP, which every email service offers. Until it's set up, development saves each email to `server/SimpleBooks.Api/outbox` instead. On a server that isn't in development, invite links can then only be shared by hand, and passwords can't be reset. Give the server the service's SMTP login and the address to send from:

```bash
cd server
dotnet user-secrets set "Email:Smtp:Host" "smtp-relay.brevo.com" --project SimpleBooks.Api
dotnet user-secrets set "Email:Smtp:Username" "<SMTP login>" --project SimpleBooks.Api
dotnet user-secrets set "Email:Smtp:Password" "<SMTP password>" --project SimpleBooks.Api
dotnet user-secrets set "Email:From" "SimpleBooks <no-reply@yourdomain.com>" --project SimpleBooks.Api
```

| Service | `Email:Smtp:Host` | Username and password |
| --- | --- | --- |
| [Brevo](https://www.brevo.com) | `smtp-relay.brevo.com` | The SMTP login and SMTP key from its SMTP & API settings |
| [Resend](https://resend.com) | `smtp.resend.com` | `resend`, and an API key |
| [Amazon SES](https://aws.amazon.com/ses/) | `email-smtp.<region>.amazonaws.com` | SMTP credentials made in the SES console |
| Gmail | `smtp.gmail.com` | Your Gmail address, and an [app password](https://support.google.com/accounts/answer/185833) |

- `Email:Smtp:Port` is 587 unless you set it. Port 465 is encrypted from the start, and any other port has to switch to encryption before the password is sent.
- `Email:From` has to be an address the service lets you send from, which usually means confirming your domain with it first.
- Links in emails start with `App:Url`, the address people open the app at. Development uses http://localhost:5173, and Render gives its own address until you set one. On a live server, set the email settings as environment variables, such as `Email__Smtp__Host`.
- To check the settings without emailing anyone, run a test inbox with `dotnet tool exec Rnwood.Smtp4dev --yes -- --smtpport=2525`, set `Email:Smtp:Host` to `localhost` and `Email:Smtp:Port` to `2525`, and read what arrives at http://localhost:5000.

### AI answers with Gemini

The assistant and the insights are written by [Gemini](https://ai.google.dev). The server works out the figures, such as who owes what, what's overdue, monthly sales and stock, and Gemini only puts them into words, so amounts come from your records. Only the signed-in company's figures are sent. Create an API key in [Google AI Studio](https://aistudio.google.com/apikey) and give it to the server:

```bash
cd server
dotnet user-secrets set "Gemini:ApiKey" "<your key>" --project SimpleBooks.Api
```

| Setting | What it does |
| --- | --- |
| `Gemini:Model` | The model, `gemini-3.5-flash-lite` unless you set it. Flash-Lite answers in a second or two, and free projects get the most requests a day with it |
| `Gemini:ThinkingLevel` | How long the model thinks before answering, `LOW` unless you set it |
| `Gemini:DailyAnswers:guest`, `:free`, `:pro` and `:business` | How many answers a company gets a day, counted from midnight in India: 10 for a guest's copy, 30 on Free, 200 on Pro and 500 on Business. Insights count as one |
| `Gemini:ServerDailyAnswers` | Answers for all companies together, 400 a day, to stay inside the Gemini project's own limit |

- Without a key, the assistant and the insights use SimpleBooks' own rules. When Gemini is too busy, the server asks once more a second later. If it still can't answer, or the day's answers are used up, the app uses its rules and says why.
- Insights are kept until the figures change, or for six hours, so opening the dashboard again doesn't use another answer.
- On a live server, set the key as the environment variable `Gemini__ApiKey`.

### Signing in with Google, X or GitHub

Each button needs an app made with that provider. Until it has one, the button says that sign-in isn't set up on this server. Make the app, give it the callback URL below, and give the server the app's client ID and secret. [User secrets](https://learn.microsoft.com/aspnet/core/security/app-secrets) keep them out of the repository:

```bash
cd server
dotnet user-secrets set "Authentication:Google:ClientId" "<client id>" --project SimpleBooks.Api
dotnet user-secrets set "Authentication:Google:ClientSecret" "<client secret>" --project SimpleBooks.Api
```

Use `X` or `GitHub` in place of `Google` for the others, then restart the server.

| Provider | Where to make the app | Callback URL |
| --- | --- | --- |
| Google | [Google Cloud console](https://console.cloud.google.com/apis/credentials), as an OAuth client ID for a web application | `http://localhost:5173/api/auth/callback/google` |
| X | [X developer console](https://developer.x.com/en/portal/dashboard), under the app's user authentication settings, as a web app | `http://127.0.0.1:5173/api/auth/callback/x` |
| GitHub | [GitHub's developer settings](https://github.com/settings/developers), as an OAuth app | `http://localhost:5173/api/auth/callback/github` |

- X's docs ask for `127.0.0.1` instead of `localhost`, so to try X, start the app with `npm run dev -- --host 127.0.0.1` and open http://127.0.0.1:5173. On X's current plans, the profile lookup each sign-in makes is a paid API call, so the X app needs API credits.
- Someone new names their company before their account is made. SimpleBooks doesn't ask X for email addresses, so people who sign up with X type theirs in as well.
- On a live server, put its address in the callback URLs, and set the keys as environment variables such as `Authentication__Google__ClientId`.

## Deploying to Render

[`render.yaml`](render.yaml) describes SimpleBooks on [Render](https://render.com): one web service built from the [`Dockerfile`](Dockerfile), and its PostgreSQL database, both in Singapore. The image holds the server and the app's built pages, so both share one address and the sign-in cookie.

1. Push the repository to GitHub. CI checks it, including that the image builds.
2. In the Render Dashboard, choose **New > Blueprint**, connect GitHub, and pick the repository.
3. Render asks for the secrets: the Gemini key, Stripe's keys and prices, and the email settings. Fill in what you have. A feature without its setting stays off, and you can add the setting later on the service's **Environment** page. If the form won't take an empty value, enter anything and delete it there afterwards.
4. Apply. The web service costs $7 a month on `0.5c-512mb`, and the database $6 a month on `0.1c-256mb` plus $0.30 per GB of storage, as of December 2026. Render's free plans also work for trying it out, but a free web service sleeps when idle, and a free database is deleted after 30 days.
5. Once it's deployed, open the address Render shows, such as `https://simplebooks.onrender.com`. The server creates the database's tables on its first start.

After that:

- Every push to `main` deploys once CI passes, and the server brings the database up to date as it starts.
- For Stripe, add the webhook endpoint at `https://<your address>/api/billing/webhook`, as described in [Taking payments with Stripe](#taking-payments-with-stripe).
- For Google, X or GitHub, add `https://<your address>/api/auth/callback/google`, `/x` or `/github` to each app, and set `Authentication__Google__ClientId`, `Authentication__Google__ClientSecret` and so on.
- For a domain of your own, add it to the service in Render, and set `App__Url` to it, such as `https://books.example.com`. Until then, links in emails use Render's address.

What the deployment relies on:

- The database is reachable only from your Render services, and the server reads Render's `postgres://` address for it.
- The keys that sign cookies and invite and reset links are kept in the database, so a deploy or restart doesn't sign anyone out.
- Render's traffic comes through Cloudflare, so the server takes each visitor's address from `CF-Connecting-IP`, which visitors can't fake, for the sign-in limits. It knows the request was https from `X-Forwarded-Proto`, so the cookie is only sent over https.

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

[`server/`](server) is an ASP.NET Core minimal API on .NET 10, keeping its data in PostgreSQL with Entity Framework Core. The app reads and saves everything through it. In development, Vite passes the app's requests for `/api` on to the server, so the sign-in cookie stays on the app's own address.

Each time it starts, the server creates its database if it isn't there yet and brings it up to date with the migrations. In development it uses the `simplebooks` database and listens on http://localhost:5080, and http://localhost:5080/api/health answers `Healthy` while the database is reachable. To use another PostgreSQL server, set `ConnectionStrings__SimpleBooks` to its connection string. To try the endpoints in a browser, open the API docs at http://localhost:5080/scalar.

| Endpoint | What it does |
| --- | --- |
| `POST /api/auth/signup` | Creates a business with you as its admin, and signs you in. Takes the company's name, an email and a password, and optionally your name and phone |
| `POST /api/auth/signin` | Signs in with an email and password |
| `POST /api/auth/guest` | Signs in as Guest Admin or Guest User, with your own copy of the sample shop that's deleted after a day |
| `POST /api/auth/signout` | Signs out |
| `GET /api/auth/me` | Who is signed in, their role and their business |
| `GET /api/auth/providers` | Which of Google, X and GitHub are set up |
| `GET /api/auth/external/{provider}` | Starts signing in with `google`, `x` or `github`. Someone new is sent on to name their company |
| `GET /api/auth/external/pending`<br>`POST /api/auth/external/complete` | Who is part-way through signing up that way, and finishing it with the company's name, plus an email if the provider didn't share one |
| `GET`, `POST /api/auth/join` | Checks an invite link, and joins the business with a password of your own |
| `POST /api/auth/forgot-password` | Emails a link to choose a new password. The answer is the same whether or not the email has an account |
| `GET`, `POST /api/auth/reset-password` | Checks a reset link, and sets the new password, which signs you in |
| `GET /api/staff` | The team, for admins |
| `POST /api/staff` | Adds someone to the team, for admins. Given a password, they can sign in straight away. Without one, they're emailed an invite link, which the answer has too |
| `POST /api/staff/{id}/invite` | A new invite link for someone who hasn't joined yet, for admins. With `{ "send": true }`, it's emailed to them as well |
| `PUT /api/staff/{id}/role` | Makes someone an admin or staff, for admins. A business always keeps at least one admin |
| `DELETE /api/staff/{id}` | Removes someone from the team, for admins. You can't remove yourself |
| `GET`, `PUT /api/business` | The business profile. Anyone in the business can read it, and an admin can change it |
| `PUT /api/business/plan` | Changes the plan without a payment, for admins. A guest's business can, to try the plans, and so can any business in development until Stripe is set up. Otherwise only the Free plan |
| `POST /api/billing/checkout` | Opens Stripe Checkout for a paid plan, for admins. Gives back the page's address |
| `POST /api/billing/portal` | Opens Stripe's billing page, to change or cancel a plan paid through Stripe, for admins |
| `POST /api/billing/webhook` | Where Stripe says a subscription changed. The signature is checked, and the plan then follows the subscription |
| `GET`, `POST /api/customers`<br>`PUT`, `DELETE /api/customers/{id}` | Customers, with what each still owes. Anyone can add one, and an admin can change or delete them |
| The same for `/api/suppliers` and `/api/products` | Suppliers and products |
| `GET`, `POST /api/invoices`<br>`GET`, `PUT`, `DELETE /api/invoices/{id}` | Invoices. Anyone can make one, and an admin can change or delete them |
| `POST /api/invoices/{id}/payments`<br>`DELETE /api/invoices/{id}/payments/{paymentId}` | Records or removes a payment, for admins |
| `POST /api/import/customers`, and the same for suppliers, products and invoices | The app's CSV imports, for admins |
| `GET /api/backup`<br>`POST /api/backup/restore` | Downloads everything, or replaces the records with a backup's. Only an admin can restore |
| `POST /api/demo/reset` | Puts a guest's copy back to the sample shop, for admins |
| `POST /api/assistant` | Answers a question about the business with Gemini, given the chat so far. Anyone signed in can ask |
| `GET /api/insights` | Gemini's insights about the business, kept until the figures change |

- Passwords are hashed by ASP.NET Core Identity and need at least 8 characters, with a capital letter, a small letter and a number. Five wrong passwords in a row lock the account for 5 minutes, and signing up, signing in, joining from an invite link and resetting a password are limited to 10 tries a minute from each IP address.
- Signing in with Google, X or GitHub never takes over an account. If the email the provider shares already has one, the person is sent back to sign in with its password.
- Invite links are signed by the server and work once, within 7 days. Reset links work once, within 2 hours. The new password ends a lockout, and signs the account out everywhere else within a minute.
- Links in emails and back from Stripe start with `App:Url`, never with the address a request names, which anyone can change to send someone's reset link to their own site.
- A plan paid through Stripe stays while Stripe retries a failed payment, and goes back to Free once the subscription is cancelled or never paid. An old subscription ending doesn't touch a newer one.
- Emails go out in the language the app is showing. Guests' companies never send any, since anyone can be a guest, and a company can send 20 invite emails an hour and an account 5 reset emails, changed with `RateLimits:InviteEmailsPerHour` and `RateLimits:ResetEmailsPerHour`.
- Signing in sets an HttpOnly cookie, which scripts on the page can't read. It's also SameSite=Lax, so another website can't make changes while you're signed in.
- Every query on customers, suppliers, products, invoices and payments is limited to the signed-in user's business by an EF Core query filter, so one business never sees another's data, even if an endpoint forgets to check.
- A changed role reaches the person's session within a minute.
- Amounts are stored as `numeric(12,2)`, exact to the paisa. Invoices keep their GST totals as issued, and each line keeps the product's name, price, HSN code and GST rate from the invoice date.
- Deleting a customer or a product leaves their invoices in place, still showing the name.
- The server works out every invoice itself: the next INV number, the customer's GSTIN and state, CGST and SGST or IGST, and the totals. An invoice can't sell more than is in stock, and editing or deleting one puts its items back first. If two invoices try to sell the last item at the same moment, the second is refused instead of overselling.
- Editing an invoice keeps the price an item was sold at, as the app does. A product added to it gets today's price.
- A payment can't be more than what's still due, or dated after today.
- Imports check every row and save nothing if one fails. Imported invoices keep their own numbers and don't change stock.
- Restoring a backup gives the records new ids, so it can go into any business, and it never changes the team or the plan.
- After changing the model, record a migration with `dotnet ef migrations add <Name> --project SimpleBooks.Api --output-dir Data/Migrations`. Run `dotnet tool restore` once first.

Run `dotnet test` in `server/` for the server's tests. They use the same PostgreSQL server, where each test class makes and then drops its own database.

## Tests

[GitHub Actions](.github/workflows/ci.yml) runs the client's linter, tests and production build, builds and tests the server against PostgreSQL, and builds the Docker image that Render deploys, on every push and pull request.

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
- [`convert.test.js`](client/src/api/convert.test.js): the server's records in the app's shapes and back, and moving data an older version saved in the browser, with new ids that still match up

The UI tests in [`client/src/test`](client/src/test) render the whole app with [Testing Library](https://testing-library.com) and use it the way a person would. They talk to a stand-in for the server, [`fakeApi.js`](client/src/test/fakeApi.js), which keeps the sample shop in memory:

- [`signIn.test.jsx`](client/src/test/signIn.test.jsx): guest sign-in, required fields, signing up with a company name, a wrong password and a second account with the same email
- [`staff.test.jsx`](client/src/test/staff.test.jsx): adding staff with a password or an invite link, emailing the link and sending it on WhatsApp, guests who can't email it, joining with it, removing someone, and a link that has expired
- [`passwordReset.test.jsx`](client/src/test/passwordReset.test.jsx): asking for a reset link without finding out whether the account exists, choosing a new password from the link, and a link that no longer works
- [`assistant.test.jsx`](client/src/test/assistant.test.jsx): answers from Gemini, the app's own rules with a note once the day's AI answers are used up and without one on a server with no key, and Gemini's insights on the dashboard
- [`pricing.test.jsx`](client/src/test/pricing.test.jsx): a guest trying a plan without paying, Stripe Checkout for a business of your own, the plan showing once Stripe confirms the payment, and a server without payments
- [`invoices.test.jsx`](client/src/test/invoices.test.jsx): the new invoice form's checks, GST and stock; recording part and full payments; staff seeing payments but not changing them
- [`language.test.jsx`](client/src/test/language.test.jsx): switching to Hindi and back, and no missing Hindi translation on any page or in the main dialogs

The server tests in [`server/SimpleBooks.Api.Tests`](server/SimpleBooks.Api.Tests) use xUnit, and the database ones run against a real PostgreSQL:

- [`GstTests.cs`](server/SimpleBooks.Api.Tests/GstTests.cs): the app's GST cases, so the server and the app agree to the paisa
- [`DemoDataTests.cs`](server/SimpleBooks.Api.Tests/DemoDataTests.cs): the sample shop matches the app's, down to the ₹11,166 still to collect
- [`DatabaseTests.cs`](server/SimpleBooks.Api.Tests/DatabaseTests.cs): the migrations match the model, the sample shop saves and loads intact, invoice numbers can't repeat within a business, deleting a customer keeps their invoices, and two stock changes at the same moment can't overwrite each other
- [`HealthTests.cs`](server/SimpleBooks.Api.Tests/HealthTests.cs): the health check answers Healthy, or Unhealthy when the database is down
- [`AuthTests.cs`](server/SimpleBooks.Api.Tests/AuthTests.cs): signing up with a company name, one account per email, the password rules, signing in, the same answer for a wrong password and an unknown email, the lockout after five wrong passwords, and signing out
- [`GuestTests.cs`](server/SimpleBooks.Api.Tests/GuestTests.cs): every guest gets their own sample shop, and expired copies are deleted with everything in them
- [`ExternalLoginTests.cs`](server/SimpleBooks.Api.Tests/ExternalLoginTests.cs): signing in with Google, X or GitHub. Someone new names their company, someone coming back goes straight in, an account isn't taken over through its email, an email is asked for when the provider doesn't share one, and cancelling at the provider ends back on the sign-in page
- [`StaffTests.cs`](server/SimpleBooks.Api.Tests/StaffTests.cs): admins add, invite and remove people and staff can't, an invite link works once, invite emails come from the admin and again on request but never from a guest's company, the hourly limit, the last admin can't step down, you can't remove yourself, and people in other businesses are out of reach
- [`PasswordResetTests.cs`](server/SimpleBooks.Api.Tests/PasswordResetTests.cs): a reset link that works once, the same answer for an email without an account, ending a lockout, no emails to guests, emails in Hindi, the hourly limit, and saying so when emails are off or can't be sent
- [`BillingTests.cs`](server/SimpleBooks.Api.Tests/BillingTests.cs), against a stand-in for Stripe: buying a plan through Checkout, which starts when Stripe's signed webhook says so, refusing a webhook Stripe didn't sign, cancelling back to Free while an old subscription ending changes nothing, Stripe's billing page, and who can switch plans without paying
- [`ProductionTests.cs`](server/SimpleBooks.Api.Tests/ProductionTests.cs): the database given as a `postgres://` address, the signing keys kept in the database, unknown API addresses, and behind Render's proxy, a sign-in limit for each visitor and a cookie sent only over https
- [`AssistantTests.cs`](server/SimpleBooks.Api.Tests/AssistantTests.cs), against a stand-in for Gemini: answers from the company's own exact figures and nobody else's, the chat so far, Hindi, staff asking, insights kept until the figures change, the daily limits, asking a busy Gemini again, and saying so when there's no key or Gemini fails
- [`TenantTests.cs`](server/SimpleBooks.Api.Tests/TenantTests.cs): queries only see the signed-in user's business, and nothing when nobody is signed in
- [`RateLimitTests.cs`](server/SimpleBooks.Api.Tests/RateLimitTests.cs): sign-in attempts are limited per minute
- [`CustomerTests.cs`](server/SimpleBooks.Api.Tests/CustomerTests.cs): what each customer owes, who can add, change and delete customers, the field checks, and invoices that stay as issued
- [`CatalogTests.cs`](server/SimpleBooks.Api.Tests/CatalogTests.cs): products and suppliers, their field checks, and who can change them
- [`InvoiceTests.cs`](server/SimpleBooks.Api.Tests/InvoiceTests.cs): numbering, CGST and SGST or IGST, the stock check, editing at the price items were sold at, and stock going back when an invoice changes or goes
- [`PaymentTests.cs`](server/SimpleBooks.Api.Tests/PaymentTests.cs): paying off an invoice, the limits on a payment, and removing one
- [`BusinessTests.cs`](server/SimpleBooks.Api.Tests/BusinessTests.cs): the profile, the plan, a backup restored into another business, and resetting a guest's copy
- [`ImportTests.cs`](server/SimpleBooks.Api.Tests/ImportTests.cs): updating and adding records, saving nothing when a row is wrong, and imported invoices

## Project structure

```text
client/                    The React app
  src/pages/               Public pages: home, features, pricing, sign in, sign up and joining a team
  src/pages/LoggedIn/      Signed-in pages: dashboard, invoices, inventory, customers, suppliers, profile, pricing
  src/Components/          Forms, tables, modals and dashboard widgets
  src/api/                 Talking to the server, and its records in the app's shapes
  src/context/             The signed-in user, the business's data, the theme and the language
  src/routes/              Route guards and layouts
  src/utilities/           GST, payments, amounts in words, CSV, forecast and insights, with their tests
  src/schemas/             Yup validation for the forms
  src/i18n/                The Hindi translations and t(), which picks the language
  src/test/                UI tests and their setup
server/                    The ASP.NET Core API
  SimpleBooks.Api/
    Program.cs             Settings, signing in, and the list of endpoints
    Domain/                Businesses, customers, products, invoices, payments and the GST rules
    Data/                  The database context, its migrations and the sample shop
    Auth/                  Signing up and in, Google, X and GitHub, invite and reset links, guests, and who can do what
    Emails/                Sending emails by SMTP or to the outbox, their hourly limits, and their words in English and Hindi
    Assistant/             Gemini: the figures it's given, the assistant and insights endpoints, and the daily limits
    Billing/               Paid plans through Stripe: Checkout, the billing page and the webhook
    Invoices/              Invoices and payments: numbers, GST and stock
    Customers/ Suppliers/ Products/ Businesses/ Imports/ Staff/
                           The other endpoints, a folder each
    Common/                The field checks with the app's messages, the app's address and language, and serving the built app
  SimpleBooks.Api.Tests/   xUnit tests, some against a real PostgreSQL database
docs/screenshots/          Images used in this README
Dockerfile                 The image Render runs: the server, with the app's built pages
render.yaml                The Render Blueprint: the web service and its database
```

## Author

Made by [Vrutik Patwa](https://github.com/Vrutik-Patwa).
