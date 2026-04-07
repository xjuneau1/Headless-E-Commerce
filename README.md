# Atlantic Compressor Storefront

A custom `Next.js` storefront for **Atlantic Compressor**, powered by **BigCommerce**. This app supports product browsing, category pages, cart management, checkout redirection, and personalized quote requests for industrial equipment.

## Features

- Browse products and categories from BigCommerce
- View featured and best-selling products
- Product detail pages with option-aware pricing
- Shopping cart with quantity updates and checkout redirect
- Personalized quote request form on product pages
- Privacy policy page and customer-facing checkout messaging
- Basic API hardening with validation, rate limiting, and Turnstile support

## Tech Stack

- `Next.js 16` (App Router)
- `React 19` + `TypeScript`
- `Tailwind CSS`
- `BigCommerce` Storefront and cart APIs
- `Resend` for quote-request emails
- `Cloudflare Turnstile` for spam prevention

## Project Structure

```text
src/app/                    App routes, pages, API routes, and UI components
src/app/components/         Reusable storefront components
src/app/lib/                BigCommerce, cart, and security helpers
src/interfaces/             Shared TypeScript interfaces
public/images/              Static site imagery and product-related assets
```

## Getting Started

### 1) Install dependencies

```bash
npm install
```

### 2) Configure environment variables

Create a `.env.local` file in the project root and add the values required for your store and email setup:

```env
BIGCOMMERCE_STORE_HASH=
BIGCOMMERCE_ACCESS_TOKEN=
BIGCOMMERCE_CLIENT_ID=
BIGCOMMERCE_CHANNEL_ID=
JWT_SECRET=
RESEND_API_KEY=
NEXT_PUBLIC_TURNSTILE_SITE_KEY=
TURNSTILE_SECRET_KEY=
```

### 3) Start the development server

```bash
npm run dev
```

Then open [http://localhost:3000](http://localhost:3000).

## Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the local development server |
| `npm run build` | Build the app for production |
| `npm run start` | Run the production build locally |
| `npm run lint` | Run project linting |

## Quote Requests

Quote requests are submitted from the product page and sent via `Resend`. In production, Turnstile should be configured with your live hostname so the form can render and verify correctly.

## Deployment Notes

- Set all required environment variables in your hosting provider.
- Values in `.env.local` apply only to local development.
- `NEXT_PUBLIC_TURNSTILE_SITE_KEY` must be present at build time for the widget to appear.
- Add your production domain to Cloudflare Turnstile hostname settings.
- Checkout is handled by **BigCommerce**, not directly by this app.

## Purpose

This repository powers the Atlantic Compressor storefront experience with a clean product catalog, quote-request workflow, and BigCommerce-backed purchasing flow.

