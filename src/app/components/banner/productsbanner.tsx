type ProductsBannerProps = {
  eyebrow?: string;
  title?: string;
  description?: string;
};

export default function ProductsBanner({
  eyebrow = "Reusable commerce template",
  title = "A flexible catalog built for any industry",
  description = "Swap your visuals, update your theme, and connect a new BigCommerce store without rebuilding the storefront from scratch.",
}: ProductsBannerProps) {
  return (
    <section className="mt-4 w-full">
      <div className="mx-auto w-full max-w-[1760px] bg-gradient-to-r from-[var(--theme-surface)] via-white to-[var(--theme-surface-alt)] px-4 py-8 shadow-[0_12px_30px_rgba(30,58,95,0.08)] sm:px-6 lg:px-10 lg:py-12 xl:px-16 2xl:px-24">
        <div className="max-w-3xl 2xl:max-w-4xl">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--theme-secondary)]">
            {eyebrow}
          </p>

          <h2 className="mt-2 text-2xl font-bold leading-tight text-[var(--theme-primary)] md:text-3xl lg:text-[2rem]">
            {title}
          </h2>

          <div className="mt-5 h-1 w-28 bg-gradient-to-r from-[var(--theme-accent)] via-[var(--theme-secondary)] to-[var(--theme-primary)]" />

          <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-600 md:text-base">
            {description}
          </p>
        </div>
      </div>
    </section>
  );
}
