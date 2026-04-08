import Link from "next/link";
import { siteConfig } from "@/app/lib/siteConfig";

export const metadata = {
  title: `Privacy Policy | ${siteConfig.company.name}`,
  description: `Learn what information ${siteConfig.company.name} collects and how it is used.`,
};

export default function PrivacyPolicyPage() {
  return (
    <main className="min-h-screen bg-white">
      <div className="mx-auto w-full max-w-[960px] px-4 py-10 md:px-8 md:py-12">
        <div className="border-b border-black/5 pb-6">
          <h1 className="mt-3 text-3xl font-semibold leading-tight text-[var(--theme-primary)] md:text-4xl">
            Privacy Policy
          </h1>
          <p className="mt-3 max-w-3xl text-sm leading-6 text-gray-600 md:text-base">
            We respect your privacy and are committed to protecting your personal information. This Privacy Policy explains how we collect, use, disclose, and safeguard your information when you visit this storefront, request a quote, use the cart, proceed to checkout through BigCommerce, or otherwise interact with our services.
          </p>
          <p className="mt-2 text-xs text-gray-500">Last updated: April 7, 2026</p>
        </div>

        <div className="mt-8 space-y-8 text-sm leading-6 text-gray-700 md:text-[15px]">
          <section className="space-y-3">
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--theme-secondary)]">
              1. Information We Collect
            </h2>
            <p>
              We collect only the categories of personal information that are currently used by this app to run the storefront, support quote requests, maintain cart functionality, and hand off checkout to BigCommerce.
            </p>

            <div className="space-y-3">
              <h3 className="font-semibold text-[var(--theme-primary)]">Quote Request Information</h3>
              <p>When you submit a quote request on a product page, we collect:</p>
              <ul className="list-disc space-y-1 pl-5 marker:text-[var(--theme-primary)]/60">
                <li>Name, email address, company name, and phone number</li>
                <li>Your message or additional details</li>
                <li>Product details, selected options, current price, and requested quantity</li>
              </ul>
              <p>
                This information is used solely to process and respond to your quote request, including sending the request details by email using Resend.
              </p>
              <p>
                When anti-spam protection is enabled, a security verification service may also process limited technical and browser interaction data to help confirm that a real person is submitting the form.
              </p>
            </div>

            <div className="space-y-3">
              <h3 className="font-semibold text-[var(--theme-primary)]">Cart Data</h3>
              <p>We store limited cart-related information in your browser’s local storage, including:</p>
              <ul className="list-disc space-y-1 pl-5 marker:text-[var(--theme-primary)]/60">
                <li>Cart ID</li>
                <li>Selected variant labels</li>
              </ul>
              <p>
                This helps preserve your shopping cart and product configuration on your device across sessions.
              </p>
            </div>

            <div className="space-y-3">
              <h3 className="font-semibold text-[var(--theme-primary)]">Cookies and Session Data</h3>
              <p>
                We use a `storefront_token` cookie to support secure storefront communication with BigCommerce and core site functionality. We do not collect payment card details in this app.
              </p>
            </div>
          </section>

          <section className="space-y-3">
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--theme-secondary)]">
              2. How We Use Your Information
            </h2>
            <ul className="list-disc space-y-1 pl-5 marker:text-[var(--theme-primary)]/60">
              <li>To process and respond to quote requests</li>
              <li>To manage your shopping cart and product configuration</li>
              <li>To support checkout and storefront operations through BigCommerce</li>
              <li>To communicate with you about your quote request or purchase-related activity</li>
              <li>To comply with legal obligations and protect our rights</li>
            </ul>
            <p>We do not use your data for marketing purposes unless you explicitly opt in.</p>
          </section>

          <section className="space-y-3">
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--theme-secondary)]">
              3. How We Share Your Information
            </h2>
            <p>We share personal information only in limited circumstances, including:</p>
            <ul className="list-disc space-y-1 pl-5 marker:text-[var(--theme-primary)]/60">
              <li>
                <span className="font-semibold text-[var(--theme-primary)]">Resend</span>, for sending quote request emails. Their privacy policy is available at <a href="https://resend.com/legal/privacy-policy" target="_blank" rel="noreferrer" className="text-[var(--theme-primary)] underline underline-offset-4">resend.com/legal/privacy-policy</a>.
              </li>
              <li>
                <span className="font-semibold text-[var(--theme-primary)]">BigCommerce</span>, for storefront, cart, and checkout operations.
              </li>
              <li>
                <span className="font-semibold text-[var(--theme-primary)]">Cloudflare Turnstile</span>, when enabled, to help protect quote request forms from spam and abuse.
              </li>
              <li>Service providers that help host and operate the site.</li>
              <li>If required by law or necessary to protect our rights, safety, or property.</li>
            </ul>
            <p>
              We do not sell your personal information. Local storage cart data remains on your device unless you take further action through the cart, checkout, or quote workflow.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--theme-secondary)]">
              4. Data Storage and Security
            </h2>
            <p>
              We use reasonable technical and organizational measures to protect your information. However, no system is completely secure, and we cannot guarantee absolute security.
            </p>
            <ul className="list-disc space-y-1 pl-5 marker:text-[var(--theme-primary)]/60">
              <li>Quote requests may be retained as needed for customer service and record-keeping.</li>
              <li>Cart data stored in local storage remains on your device until it is cleared or replaced.</li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--theme-secondary)]">
              5. Your Rights and Choices
            </h2>
            <p>
              Depending on where you live, you may have rights regarding your personal information, such as access, correction, deletion, or restriction of certain uses. To make a privacy-related request, please contact us using the contact information provided on this site.
            </p>
            <p>
              You can also manage cookies through your browser settings. Clearing local storage will reset your cart.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--theme-secondary)]">
              6. Children’s Privacy
            </h2>
            <p>
              This site is not intended for children under 16, and we do not knowingly collect personal information from children.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--theme-secondary)]">
              7. International Transfers
            </h2>
            <p>
              If you access this site from outside the United States, your information may be processed in the United States or other countries where our service providers operate.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--theme-secondary)]">
              8. Changes to This Privacy Policy
            </h2>
            <p>
              We may update this Privacy Policy from time to time. Any changes will be posted on this page and reflected by an updated “Last updated” date.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--theme-secondary)]">
              9. Contact Us
            </h2>
            <p>
              If you have questions about this Privacy Policy or our data practices, please contact <span className="font-semibold text-[var(--theme-primary)]">{siteConfig.company.name}</span> using the contact details provided on this site.
            </p>
          </section>
        </div>

        <div className="mt-10 border-t border-black/5 pt-6">
          <Link
            href="/products"
            className="inline-flex bg-[var(--theme-primary)] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[var(--theme-primary-dark)]"
          >
            Back to products
          </Link>
        </div>
      </div>
    </main>
  );
}
