import Image from "next/image";

export default function ProductsBanner() {
  return (
    <section className="w-full px-2 py-2 md:px-3 md:py-3">
      <div className="mx-auto grid w-full max-w-[1800px] gap-4 py-4 lg:items-center lg:gap-8">
        <div className="min-w-0">
          <h2 className="mt-3 text-2xl font-bold leading-tight text-[#1E3A5F] md:text-3xl">
            Performance equipment built for demanding operations
          </h2>

          <p className="mt-2 max-w-2xl text-sm text-slate-600 md:text-base">
            Everything you need to keep compressed air systems running at peak reliability.
          </p>
        </div>
      </div>
    </section>
  );
}
