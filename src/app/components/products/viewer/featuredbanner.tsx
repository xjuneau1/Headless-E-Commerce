type FeaturedBannerProps = {
  count: number;
  eyebrow?: string;
  title?: string;
  highlight?: string;
  description?: string;
};

export default function FeaturedBanner({
  count,
  eyebrow = "Featured products",
  title = "Featured items",
  highlight = "from your catalog",
  description = "A curated selection powered directly by your connected store data.",
}: FeaturedBannerProps) {
  return (
    <div className="w-full bg-linear-to-r from-[var(--theme-surface)] to-[var(--theme-surface-alt)] px-4 pt-8 md:px-8">
      <div className="flex flex-col items-start gap-4 p-6 md:p-8">
        <div className="max-w-2xl">
          <p className="flex items-center gap-2 text-xs uppercase tracking-[0.25em] text-gray-500">
            <span className="h-2 w-2 rounded-full bg-[var(--theme-accent)]" />
            {eyebrow}
          </p>

          <h2 className="mt-3 text-3xl font-bold leading-tight text-gray-900 md:text-4xl">
            {title}
            <span className="block text-[var(--theme-primary)]">{highlight}</span>
          </h2>

          <div className="mt-5 h-1 w-28 bg-gradient-to-r from-[var(--theme-accent)] via-[var(--theme-secondary)] to-[var(--theme-primary)]" />

          <p className="mt-4 text-base text-gray-600 md:text-lg">
            {description} {count > 0 ? `Currently showing ${count.toLocaleString()} featured item${count === 1 ? "" : "s"}.` : ""}
          </p>
        </div>
      </div>
    </div>
  );
}
