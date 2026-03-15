export default function About() {
  return (
    <section className="w-full bg-linear-to-r from-[#F4F6F8] to-[#E9EDF2] px-6 pb-4 pt-12 md:px-10">
      <div className="mx-auto max-w-7xl text-center">

        <p className="text-xs uppercase tracking-[0.25em] text-gray-500 mb-4">
          Atlantic Compressor
        </p>

        <h2 className="text-4xl font-extrabold leading-tight text-gray-900 md:text-5xl">
          Powering businesses with
          <span className="block text-[#1E3A5F]">
            reliable compressed air
          </span>
        </h2>

        <div className="mx-auto mt-6 h-1 w-28 bg-gradient-to-r from-[#8FB2D9] via-[#4A6D96] to-[#1E3A5F]" />

        <p className="mx-auto mt-8 max-w-4xl text-lg leading-relaxed text-gray-600 md:text-xl">
          Atlantic Compressor is dedicated to providing high-quality compressed air solutions to
          businesses of all sizes. With a focus on reliability, efficiency, and customer satisfaction,
          we offer a wide range of products and services designed to meet your specific needs.
        </p>

      </div>
    </section>
  );
}
