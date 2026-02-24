import ImageSlider from "./carousel/imageslider";
import Link from "next/link";
export default function Welcome() {

  return (
    <>
      <div className="w-full flex flex-col items-center pb-14">
        <div className="w-full max-w-6xl mx-auto flex flex-col items-center">
          <h1 className="mt-12 text-4xl md:text-6xl font-extrabold tracking-wide text-gray-900 text-center px-4">
            Atlantic Compressor
          </h1>

          <p className="mt-6 text-base md:text-lg text-gray-600 text-center max-w-3xl px-4" data-aos="fade-left">
            Your one-stop shop for all your compressed air needs! We specialize in
            providing top-quality air compressors, dryers, and accessories to keep
            your operations running smoothly.
          </p>
          <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
            <Link
              href="/products"
              className="px-6 py-3 rounded-xl bg-black text-white text-sm font-semibold shadow-sm hover:shadow-md transition hover:scale-[1.02]"
            >
              Shop Products
            </Link>

            <a
              href="tel:4078451927"
              className="px-6 py-3 rounded-xl border border-black/10 bg-white text-sm font-semibold text-gray-900 shadow-sm hover:shadow transition"
            >
              Call Sales
            </a>
          </div>
        </div>


        <ImageSlider />
      </div>
    </>
  )
}