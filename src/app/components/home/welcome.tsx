import ImageSlider from "./carousel/imageslider";
import Link from "next/link";
import SiteLogo from "@/app/components/shared/SiteLogo";
import { siteConfig } from "@/app/lib/siteConfig";

type WelcomeProps = {
  description?: string;
  primaryCtaLabel?: string;
  primaryCtaHref?: string;
  secondaryCtaLabel?: string;
  secondaryCtaHref?: string;
};

export default function Welcome({
  description = siteConfig.home.heroDescription,
  primaryCtaLabel = siteConfig.home.heroPrimaryCtaLabel,
  primaryCtaHref = "/products",
  secondaryCtaLabel = siteConfig.home.heroSecondaryCtaLabel,
  secondaryCtaHref = siteConfig.company.phoneHref,
}: WelcomeProps) {
  return (
    <ImageSlider>
      <div className="mx-auto flex w-full max-w-6xl items-center px-4 py-16 sm:px-6 md:px-8">
        <div className="relative max-w-3xl text-white">
          <div className="relative z-10">
            <SiteLogo
              variant="light"
              width={500}
              height={80}
              priority
              className="mb-6 h-auto w-full max-w-[260px] object-contain sm:max-w-[320px]"
            />

            <div className="mt-5 h-1 w-28 rounded-full bg-gradient-to-r from-[var(--theme-accent)] via-[var(--theme-secondary)] to-[var(--theme-primary)]" />

            <p
              className="mt-6 max-w-2xl text-2xl text-white/85 sm:text-3xl md:text-4xl"
              data-aos="fade-left"
            >
              {description}
            </p>

            <div className="mt-8 flex flex-col items-start gap-3 sm:flex-row sm:items-center">
              <Link
                href={primaryCtaHref}
                className="rounded-xl border border-[var(--theme-primary)] bg-[var(--theme-primary)] px-6 py-3 text-sm font-semibold text-white shadow-[0_14px_35px_rgba(30,58,95,0.35)] transition hover:scale-105 hover:bg-[var(--theme-primary-dark)] hover:shadow-[0_18px_40px_rgba(22,46,75,0.42)]"
              >
                {primaryCtaLabel}
              </Link>

              <a
                href={secondaryCtaHref}
                className="rounded-xl border border-[var(--theme-accent)]/40 bg-[var(--theme-primary)]/20 px-6 py-3 text-sm font-semibold text-white shadow-sm backdrop-blur-sm transition hover:bg-[var(--theme-primary)]/35 hover:shadow-[0_12px_32px_rgba(30,58,95,0.22)]"
              >
                {secondaryCtaLabel}
              </a>
            </div>
          </div>
        </div>
      </div>
    </ImageSlider>
  );
}
