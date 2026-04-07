import Image from "next/image";

export default function ProductsBanner() {
  return (
    <section className="w-full mt-4">
      <div className="mx-auto w-full max-w-[1760px] bg-gradient-to-r from-[#F7FAFD] via-white to-[#EEF4F9] px-4 py-8 shadow-[0_12px_30px_rgba(30,58,95,0.08)] sm:px-6 lg:px-10 lg:py-12 xl:px-16 2xl:px-24">
        <div className="max-w-3xl 2xl:max-w-4xl">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#35597E]">
            Industrial air solutions
          </p>

          <h2 className="mt-2 text-2xl font-bold leading-tight text-[#1E3A5F] md:text-3xl lg:text-[2rem]">
            <span className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-end sm:gap-3">
              <span className="flex items-end self-start">
                <Image
                  src="/images/Atlantic_logo_hires.png"
                  alt="Atlantic Compressor"
                  width={500}
                  height={150}
                  className="h-auto w-[180px] md:w-[220px] lg:w-[300px]"
                  priority
                />
              </span>
              <span className="sm:flex sm:items-end sm:pt-3 lg:pt-6">keeps your operation running smoothly</span>
              
            </span>
          </h2>

          <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-600 md:text-base">
            Explore dependable air compressors, parts, and system solutions built to keep production moving.
          </p>
        </div>
      </div>
    </section>
  );
}
