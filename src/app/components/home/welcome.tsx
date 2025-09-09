import ImageSlider from "./carousel/imageslider";

export default function Welcome() {

  return (
    <>
      <div className="w-full flex flex-col items-center">
        <div className="text-5xl text-center text-wrap text-[#065084] text-outline-2 [text-shadow:_2px_4px_6px_rgba(0,0,0,0.8)] font-bold my-10">
          Atlantic Compressor
        </div>
        <div className="text-lg text-center max-w-3xl mb-10 mx-4 border-b border-[#FF9500] rounded" data-aos="fade-left">
          Your one-stop shop for all your compressed air needs! We specialize in
          providing top-quality air compressors, dryers, and accessories to keep
          your operations running smoothly.
        </div>
        <ImageSlider />
      </div>
    </>
  )
}