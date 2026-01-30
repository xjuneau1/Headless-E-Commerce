"use client";
import { useState, useEffect } from "react";
import Image from "next/image";

export default function ImageSlider() {
  const images = [
    "/images/CPBG 20-34 group 1.jpg",
    "/images/LIne Filters CP.png",
    "/images/mattei.jpg",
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
    <div className="w-full mt-10">
      <div
        className="
          relative
          mx-auto
          max-w-6xl
          h-[260px] sm:h-[340px] md:h-[420px]
          rounded-3xl
          overflow-hidden
          border border-black/10
          shadow-xl
          bg-gray-100
        "
      >
        <Image
          key={currentIndex}
          src={images[currentIndex]}
          alt={`Product showcase ${currentIndex + 1}`}
          fill
          priority
          className="
            object-cover
            transition-opacity
            duration-700
            ease-in-out
          "
          sizes="(min-width: 1024px) 1200px, (min-width: 640px) 90vw, 100vw"
        />

        {/* subtle dark gradient for contrast */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/20 via-transparent to-transparent" />

        {/* slide indicators */}
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex gap-2">
          {images.map((_, i) => (
            <div
              key={i}
              className={`h-2 w-2 rounded-full transition ${
                i === currentIndex ? "bg-white" : "bg-white/50"
              }`}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
