import Image from "next/image";
import ImageSlider from "./carousel/imageslider";
import Link from "next/link";
export default function Welcome() {

  return (
    <ImageSlider>
      <div className="mx-auto flex w-full max-w-6xl items-center px-4 py-16 sm:px-6 md:px-8">
        <div className="relative max-w-3xl text-white">
          <div className="relative z-10">
            <Image
              src="/images/AC_logo_nobg_invert_0.png"
              alt="Atlantic Compressor logo"
              width={500}
              height={80}
              className="mb-6"
            />
            {/* <h1 className="mt-6 text-5xl font-extrabold uppercase tracking-[0.08em] text-white drop-shadow-[0_4px_20px_rgba(0,0,0,0.45)] sm:text-6xl md:text-7xl lg:text-8xl">
              Atlantic
              <span className="block text-[#D7E5F5] [text-shadow:0_0_30px_rgba(74,109,150,0.45)]">
                Compressor
              </span>
            </h1> */}

            <div className="mt-5 h-1 w-28 rounded-full bg-gradient-to-r from-[#8FB2D9] via-[#4A6D96] to-[#1E3A5F]" />

            <p
              className="mt-6 max-w-2xl text-base text-white/85 sm:text-lg md:text-xl"
              data-aos="fade-left"
            >
              Your one-stop shop for all your compressed air needs! We specialize in
              providing top-quality air compressors, dryers, and accessories to keep
              your operations running smoothly.
            </p>

            <div className="mt-8 flex flex-col items-start gap-3 sm:flex-row sm:items-center">
              <Link
                href="/products"
                className="rounded-xl border border-[#1E3A5F] bg-[#1E3A5F] px-6 py-3 text-sm font-semibold text-white shadow-[0_14px_35px_rgba(30,58,95,0.35)] transition hover:scale-105 hover:bg-[#162E4B] hover:shadow-[0_18px_40px_rgba(22,46,75,0.42)]"
              >
                Shop Products
              </Link>

              <a
                href="tel:4078451927"
                className="rounded-xl border border-[#8FB2D9]/40 bg-[#1E3A5F]/18 px-6 py-3 text-sm font-semibold text-white shadow-sm backdrop-blur-sm transition hover:bg-[#1E3A5F]/32 hover:shadow-[0_12px_32px_rgba(30,58,95,0.22)]"
              >
                Call Sales
              </a>
            </div>
          </div>
        </div>
      </div>
    </ImageSlider>
  )
}
