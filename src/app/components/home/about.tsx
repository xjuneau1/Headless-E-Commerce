type AboutProps = {
  title?: string;
  highlight?: string;
  description?: string;
};

export default function About({
  title = "Built to flex with your business",
  highlight = "connect, customize, and launch",
  description = "Use this starter to power different storefronts with the same core shopping, quote, and checkout experience while swapping in each brand’s own content and styling.",
}: AboutProps) {
  return (
    <section className="w-full bg-linear-to-r from-[var(--theme-surface)] to-[var(--theme-surface-alt)] px-6 pb-4 pt-12 md:px-10">
      <div className="mx-auto max-w-7xl text-center">
        <h2 className="text-4xl font-extrabold leading-tight text-gray-900 md:text-5xl">
          {title}
          <span className="block text-[var(--theme-primary)]">{highlight}</span>
        </h2>

        <div className="mx-auto mt-6 h-1 w-28 bg-gradient-to-r from-[var(--theme-accent)] via-[var(--theme-secondary)] to-[var(--theme-primary)]" />

        <p className="mx-auto mt-8 max-w-4xl text-lg leading-relaxed text-gray-600 md:text-xl">
          {description}
        </p>
      </div>
    </section>
  );
}
