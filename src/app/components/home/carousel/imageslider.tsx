"use client"
import { useState, useEffect } from "react";
import Image from "next/image";
export default function ImageSlider() {
  const images = [
    "/images/CPBG 20-34 group 1.jpg",
    "/images/LIne Filters CP.png",
    "/images/mattei.jpg"
  ];
  const [currentIndex, setCurrentIndex] = useState(2);
  const nextSlide = () => {
    setCurrentIndex((prevIndex) => (prevIndex + 1) % images.length);
  };

  useEffect(() => {
    if (images.length === 0) return;
    const interval = setInterval(() => {
      nextSlide();
    }, 5000);
    return () => clearInterval(interval);
  }, []
  )

  return (
    <>
      <div className="relative w-7/8 m-4 bg-transparent">
        <div
          className="h-[300px] rounded-2xl overflow-hidden"
        >
          <Image
            src={images[currentIndex]}
            alt={`Slider Image ${currentIndex + 1}`}
            layout="fill"
            objectFit="cover"
            className="rounded-xl transition-all duration-500 ease-in-out"
            loading="lazy"
          />
        </div>
      </div>
    </>
  )
}   