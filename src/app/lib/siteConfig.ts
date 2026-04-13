import type { CSSProperties } from "react";

function readText(value: string | undefined, fallback: string): string {
  const trimmed = value?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : fallback;
}

function normalizeUrl(value: string | undefined, fallback: string): string {
  const candidate = readText(value, fallback);

  try {
    return new URL(candidate).toString().replace(/\/+$/, "");
  } catch {
    return fallback;
  }
}

function toPhoneHref(phone: string): string {
  const normalized = phone.replace(/[^\d+]/g, "");
  return normalized ? `tel:${normalized}` : "tel:+15551234567";
}

function parseList(value: string | undefined, fallback: string[]): string[] {
  const items = (value ?? "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

  return items.length > 0 ? Array.from(new Set(items)) : fallback;
}

const siteName = readText(process.env.NEXT_PUBLIC_SITE_NAME, "Storefront Template");
const siteUrl = normalizeUrl(
  process.env.NEXT_PUBLIC_SITE_URL ??
    process.env.NEXT_PUBLIC_APP_URL ??
    process.env.NEXT_PUBLIC_BASE_URL,
  "http://localhost:3000"
);
const contactEmail = readText(process.env.NEXT_PUBLIC_CONTACT_EMAIL, "hello@example.com");
const contactPhone = readText(process.env.NEXT_PUBLIC_CONTACT_PHONE, "(555) 123-4567");
const contactPhoneHref = readText(
  process.env.NEXT_PUBLIC_CONTACT_PHONE_HREF,
  toPhoneHref(contactPhone)
);
const siteHost = (() => {
  try {
    return new URL(siteUrl).host;
  } catch {
    return "localhost:3000";
  }
})();

export const siteConfig = {
  company: {
    name: siteName,
    legalName: readText(process.env.NEXT_PUBLIC_LEGAL_NAME, siteName),
    siteUrl,
    logoAlt: readText(process.env.NEXT_PUBLIC_LOGO_ALT, `${siteName} logo`),
    logoLight: readText(process.env.NEXT_PUBLIC_LOGO_LIGHT, ""),
    logoDark: readText(process.env.NEXT_PUBLIC_LOGO_DARK, ""),
    bigcommerceLogo: readText(process.env.NEXT_PUBLIC_BIGCOMMERCE_LOGO, ""),
    email: contactEmail,
    phoneDisplay: contactPhone,
    phoneHref: contactPhoneHref,
    footerSummary: readText(
      process.env.NEXT_PUBLIC_FOOTER_SUMMARY,
      "A reusable BigCommerce storefront template for catalogs, quotes, and checkout flows."
    ),
    footerCredit: readText(
      process.env.NEXT_PUBLIC_FOOTER_CREDIT,
      "Built with Next.js and BigCommerce."
    ),
  },
  seo: {
    title: readText(
      process.env.NEXT_PUBLIC_SEO_TITLE,
      `${siteName} | Reusable BigCommerce Storefront`
    ),
    description: readText(
      process.env.NEXT_PUBLIC_SEO_DESCRIPTION,
      "A reusable ecommerce storefront template powered by BigCommerce, ready to be rebranded for different businesses."
    ),
  },
  home: {
    heroDescription: readText(
      process.env.NEXT_PUBLIC_HERO_DESCRIPTION,
      "Connect your BigCommerce catalog, swap your branding, and launch a polished storefront for any business."
    ),
    heroPrimaryCtaLabel: readText(process.env.NEXT_PUBLIC_HERO_PRIMARY_CTA, "Shop Products"),
    heroSecondaryCtaLabel: readText(process.env.NEXT_PUBLIC_HERO_SECONDARY_CTA, "Contact Sales"),
    aboutTitle: readText(process.env.NEXT_PUBLIC_ABOUT_TITLE, "Built to flex with your business"),
    aboutHighlight: readText(process.env.NEXT_PUBLIC_ABOUT_HIGHLIGHT, "connect, customize, and launch"),
    aboutDescription: readText(
      process.env.NEXT_PUBLIC_ABOUT_DESCRIPTION,
      "Use this starter to power different storefronts with the same core shopping, quote, and checkout experience while swapping in each brand’s own content and styling."
    ),
    carouselImages: parseList(process.env.NEXT_PUBLIC_CAROUSEL_IMAGES, []),
    logoBannerTitle: readText(process.env.NEXT_PUBLIC_LOGO_BANNER_TITLE, "Brands in your catalog"),
    logoBannerDescription: readText(
      process.env.NEXT_PUBLIC_LOGO_BANNER_DESCRIPTION,
      "Brand filters are generated from your connected store data and matched to any logo assets you add."
    ),
    logoBannerHelper: readText(
      process.env.NEXT_PUBLIC_LOGO_BANNER_HELPER,
      "Select a brand to jump directly into matching products."
    ),
  },
  catalog: {
    productsBannerEyebrow: readText(process.env.NEXT_PUBLIC_PRODUCTS_BANNER_EYEBROW, "Reusable commerce template"),
    productsBannerTitle: readText(process.env.NEXT_PUBLIC_PRODUCTS_BANNER_TITLE, "A flexible catalog built for any industry"),
    productsBannerDescription: readText(
      process.env.NEXT_PUBLIC_PRODUCTS_BANNER_DESCRIPTION,
      "Swap your visuals, update your theme, and connect a new BigCommerce store without rebuilding the storefront from scratch."
    ),
    viewerEyebrow: readText(process.env.NEXT_PUBLIC_CATALOG_EYEBROW, "Product catalog"),
    viewerTitle: readText(process.env.NEXT_PUBLIC_CATALOG_TITLE, "Browse the catalog"),
    viewerHighlight: readText(process.env.NEXT_PUBLIC_CATALOG_HIGHLIGHT, "Products"),
    viewerDescription: readText(
      process.env.NEXT_PUBLIC_CATALOG_DESCRIPTION,
      "Search, filter, and shop the items currently synced from your store."
    ),
    featuredEyebrow: readText(process.env.NEXT_PUBLIC_FEATURED_EYEBROW, "Featured products"),
    featuredTitle: readText(process.env.NEXT_PUBLIC_FEATURED_TITLE, "Featured items"),
    featuredHighlight: readText(process.env.NEXT_PUBLIC_FEATURED_HIGHLIGHT, "from your catalog"),
    featuredDescription: readText(
      process.env.NEXT_PUBLIC_FEATURED_DESCRIPTION,
      "A curated selection powered directly by your connected store data."
    ),
    emptyCartDescription: readText(
      process.env.NEXT_PUBLIC_EMPTY_CART_DESCRIPTION,
      "Browse the current catalog and add items to get started."
    ),
  },
  quote: {
    defaultMessage: readText(
      process.env.NEXT_PUBLIC_QUOTE_DEFAULT_MESSAGE,
      `I'm interested in a quote from ${siteName}.`
    ),
    generalRequestLabel: readText(process.env.NEXT_PUBLIC_QUOTE_REQUEST_LABEL, "General product quote"),
    generalHelpText: readText(
      process.env.NEXT_PUBLIC_QUOTE_HELP_TEXT,
      "Tell us about the products or services you need and our team will follow up."
    ),
  },
  theme: {
    primary: readText(process.env.NEXT_PUBLIC_THEME_PRIMARY, "#1E3A5F"),
    primaryDark: readText(process.env.NEXT_PUBLIC_THEME_PRIMARY_DARK, "#162E4B"),
    secondary: readText(process.env.NEXT_PUBLIC_THEME_SECONDARY, "#35597E"),
    accent: readText(process.env.NEXT_PUBLIC_THEME_ACCENT, "#8FB2D9"),
    nav: readText(process.env.NEXT_PUBLIC_THEME_NAV, "#08111C"),
    surface: readText(process.env.NEXT_PUBLIC_THEME_SURFACE, "#F7FAFD"),
    surfaceAlt: readText(process.env.NEXT_PUBLIC_THEME_SURFACE_ALT, "#EEF4FA"),
    text: readText(process.env.NEXT_PUBLIC_THEME_TEXT, "#111827"),
  },
  checkoutHosts: parseList(process.env.NEXT_PUBLIC_CHECKOUT_HOSTS, [siteHost]),
} as const;

export const siteThemeStyles = {
  "--theme-primary": siteConfig.theme.primary,
  "--theme-primary-dark": siteConfig.theme.primaryDark,
  "--theme-secondary": siteConfig.theme.secondary,
  "--theme-accent": siteConfig.theme.accent,
  "--theme-nav": siteConfig.theme.nav,
  "--theme-surface": siteConfig.theme.surface,
  "--theme-surface-alt": siteConfig.theme.surfaceAlt,
  "--theme-text": siteConfig.theme.text,
} as CSSProperties;
