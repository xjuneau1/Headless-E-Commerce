export default function FeaturedBanner({ count }: { count: number }) {
  return (
    <div className="w-full bg-linear-to-r from-[#F4F6F8] to-[#E9EDF2] px-4 pt-8 md:px-8">
      <div className="flex flex-col items-start gap-4 p-6 md:p-8">
        <div className="max-w-2xl">
          <p className="flex items-center gap-2 text-xs uppercase tracking-[0.25em] text-gray-500">
            <span className="h-2 w-2 rounded-full bg-[#8FB2D9]" />
            Featured Selection
          </p>

          <h2 className="mt-3 text-3xl font-bold leading-tight text-gray-900 md:text-4xl">
            Compressors that stand out
            <span className="block text-[#1E3A5F]">from the crowd</span>
          </h2>

          <div className="mt-5 h-1 w-28 bg-gradient-to-r from-[#8FB2D9] via-[#4A6D96] to-[#1E3A5F]" />

          <p className="mt-4 text-base text-gray-600 md:text-lg">
            A curated selection of our best-selling and most popular compressors,
            handpicked just for you.
          </p>
        </div>
      </div>
    </div>
  );
}
