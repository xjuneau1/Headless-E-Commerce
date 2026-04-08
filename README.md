# BigCommerce Storefront Template

A reusable `Next.js` storefront template powered by **BigCommerce**. It includes catalog browsing, category filtering, cart management, checkout redirection, quote requests, and centralized branding so the same app can be re-skinned for different businesses.

## ✅ What this template gives you

- BigCommerce-backed product, category, and cart flows
- Featured products and brand filtering
- Product detail pages with option-aware pricing
- Quote request form with `Resend` + optional `Cloudflare Turnstile`
- Config-driven branding, contact info, metadata, and theme colors
- A reusable `.env.example` for store setup and rebranding

## 🧱 Core template files

| File | Purpose |
| --- | --- |
| `src/app/lib/siteConfig.ts` | Centralized brand copy, logos, contact info, and theme tokens |
| `.env.example` | All BigCommerce, brand, checkout, and quote email settings |
| `public/images/template-logo-*.svg` | Default placeholder logos you can replace |
| `src/app/components/**` | Static presentational components driven by config/data |

## 🚀 Quick start

### 1. Install dependencies

```bash
npm install
```

### 2. Create your env file

Copy `.env.example` to `.env.local` and fill in your BigCommerce credentials:

```bash
cp .env.example .env.local
```

Required values:

```env
BIGCOMMERCE_STORE_HASH=
BIGCOMMERCE_ACCESS_TOKEN=
BIGCOMMERCE_CLIENT_ID=
BIGCOMMERCE_CHANNEL_ID=
BIGCOMMERCE_API_BASE_URL=https://api.bigcommerce.com/stores/YOUR_STORE_HASH
JWT_SECRET=
NEXT_PUBLIC_SITE_URL=http://localhost:3000
NEXT_PUBLIC_CHECKOUT_HOSTS=localhost:3000,YOUR_STORE_HASH.mybigcommerce.com
```

### 3. Rebrand the storefront

Update either:

1. `.env.local` values like `NEXT_PUBLIC_SITE_NAME`, `NEXT_PUBLIC_CONTACT_EMAIL`, and the `NEXT_PUBLIC_THEME_*` colors
2. Logo assets referenced by `NEXT_PUBLIC_LOGO_LIGHT` and `NEXT_PUBLIC_LOGO_DARK`
3. Optional copy defaults in `src/app/lib/siteConfig.ts`

### 4. Start the app

```bash
npm run dev
```

Then open [http://localhost:3000](http://localhost:3000).

## 🛍️ Template workflow

When you want to launch a storefront for a new business:

1. Add that business’s BigCommerce credentials to `.env.local`
2. Update the public branding/theme variables
3. Replace the logo assets if needed
4. Adjust any business-specific copy in `siteConfig.ts`
5. Deploy the same codebase with the new configuration

## 📦 Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the local development server |
| `npm run build` | Build the app for production |
| `npm run start` | Run the production build locally |
| `npm run lint` | Run project linting |

## 🔐 Notes

- Checkout is handled by **BigCommerce**, not by this app directly.
- Quote emails can be routed with `QUOTE_REQUEST_TO_EMAIL` and `QUOTE_REQUEST_FROM_EMAIL`.
- Turnstile is optional and only appears when `NEXT_PUBLIC_TURNSTILE_SITE_KEY` is configured.
- Add your production domain to both your host settings and Turnstile allowed hostnames.

