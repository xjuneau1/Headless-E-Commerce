
export default function ProductsBanner() {
  return (
    <div className="mt-8 w-full border-b border-t border-black/10 bg-linear-to-r from-[#F4F6F8] to-[#E9EDF2] px-4 py-12 shadow-sm md:px-8">
      <div className="flex flex-col items-center justify-center gap-6 p-6 text-center md:p-8">
        <div className="mx-auto max-w-2xl">
          <p className="text-center text-xs uppercase tracking-[0.25em] text-gray-500">
              Trusted Industrial Air Solutions
          </p>

          <h2 className="mt-3 text-center text-3xl font-bold leading-tight text-gray-900 md:text-4xl">
            Performance equipment
            <span className="block text-[#1E3A5F]">
                built for demanding operations
            </span>
          </h2>

          <div className="mx-auto mt-5 h-1 w-28 bg-gradient-to-r from-[#8FB2D9] via-[#4A6D96] to-[#1E3A5F]" />

          <p className="mt-4 text-center text-base text-gray-600 md:text-lg">
            Everything you need to keep compressed air systems running at peak reliability.
          </p>
        </div>

        <div className="flex w-full justify-center">
          <ul className="mx-auto grid max-w-2xl grid-cols-1 gap-3 text-sm font-medium text-gray-700 sm:grid-cols-2">
            <li className="flex items-center justify-center gap-2 rounded-full border border-[#1E3A5F]/12 bg-white/70 px-4 py-2">
              <span className="h-2 w-2 rounded-full bg-[#8FB2D9]" />
              Rotary Screw Compressors
            </li>
            <li className="flex items-center justify-center gap-2 rounded-full border border-[#1E3A5F]/12 bg-white/70 px-4 py-2">
              <span className="h-2 w-2 rounded-full bg-[#8FB2D9]" />
              Dryers and Filtration
            </li>
            <li className="flex items-center justify-center gap-2 rounded-full border border-[#1E3A5F]/12 bg-white/70 px-4 py-2">
              <span className="h-2 w-2 rounded-full bg-[#8FB2D9]" />
              OEM Parts
            </li>
            <li className="flex items-center justify-center gap-2 rounded-full border border-[#1E3A5F]/12 bg-white/70 px-4 py-2">
              <span className="h-2 w-2 rounded-full bg-[#8FB2D9]" />
              Same Day Shipping
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
}
