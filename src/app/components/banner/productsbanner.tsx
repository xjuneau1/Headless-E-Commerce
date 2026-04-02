export default function ProductsBanner() {
  return (
    <section className="w-full">
      <div className="mx-auto w-full bg-gradient-to-r from-[#F7FAFD] via-white to-[#EEF4F9] px-4 py-8 shadow-[0_12px_30px_rgba(30,58,95,0.08)] sm:px-6 lg:px-6 lg:py-12">
        <div className="max-w-3xl">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#35597E]">
            Industrial air solutions
          </p>

          <h2 className="mt-2 text-2xl font-bold leading-tight text-[#1E3A5F] md:text-3xl lg:text-[2rem]">
            Power your operation with <span className="lg:text-[2.25rem] font-extrabold text-[#102A43]">Atlantic Compressor</span>.
          </h2>

          <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-600 md:text-base">
            Explore dependable air compressors, parts, and system solutions built to keep production moving.
          </p>
        </div>
      </div>
    </section>
  );
}
