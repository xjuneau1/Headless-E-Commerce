"use client";
import { useState, useEffect, type ReactNode } from "react";
import Image from "next/image";

type ImageSliderProps = {
  children?: ReactNode;
};

export default function ImageSlider({ children }: ImageSliderProps) {
  const images = [
    "/images/homepagepics/1.JPG",
    "/images/homepagepics/ADS Dryer.jpg",
    "/images/homepagepics/Mattei Blade.jpg",
    "/images/homepagepics/Picture CPS 400 - 150_ 400 - 200.png",
    "/images/homepagepics/PSA_oxygen_generator_family.png",
    "/images/homepagepics/SRP-4015-Dynamic-SOA.jpg",
  ];

  const [currentIndex, setCurrentIndex] = useState(0);

  useEffect(() => {
    if (!images.length) return;

    const interval = setInterval(() => {
      setCurrentIndex((i) => (i + 1) % images.length);
    }, 5000);

    return () => clearInterval(interval);
  }, []);

  return (
    <section
      className="
        relative
        w-full
        min-h-[420px] sm:min-h-[500px] md:min-h-[620px]
        overflow-hidden
        bg-gray-950
      "
    >
      <div className="absolute inset-0">
        {images.map((image, index) => (
          <Image
            key={image}
            src={image}
            alt={`Product showcase ${index + 1}`}
            fill
            priority={index === 0}
            aria-hidden={index !== currentIndex}
            className={`
              object-cover
              transition-opacity
              duration-1000
              ease-in-out
              ${index === currentIndex ? "opacity-100" : "opacity-0"}
            `}
            sizes="100vw"
          />
        ))}
      </div>

      <div className="absolute inset-0 bg-black/55" />
      <div className="absolute inset-0 bg-gradient-to-r from-black/70 via-black/45 to-black/55" />
      <div className="absolute inset-y-0 left-0 w-[42%] bg-gradient-to-r from-[#1E3A5F]/35 via-[#1E3A5F]/12 to-transparent" />

      <div className="relative z-10 flex min-h-[420px] sm:min-h-[500px] md:min-h-[620px] items-center">
        {children}
      </div>

      <div className="absolute bottom-6 left-1/2 z-10 flex -translate-x-1/2 gap-2">
        {images.map((_, i) => (
          <button
            key={i}
            type="button"
            onClick={() => setCurrentIndex(i)}
            aria-label={`Go to slide ${i + 1}`}
            aria-current={i === currentIndex ? "true" : "false"}
            className={`h-2.5 w-8 rounded-full transition ${
              i === currentIndex
                ? "bg-[#8FB2D9] shadow-[0_0_18px_rgba(143,178,217,0.75)]"
                : "bg-white/45 hover:bg-white/70"
            }`}
          />
        ))}
      </div>
    </section>
  );
}
