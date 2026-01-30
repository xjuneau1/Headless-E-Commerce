export default function About() {
  return (
    <section className="w-full px-6 md:px-10 py-20 bg-white border-t border-black/5">
      <div className="max-w-5xl mx-auto text-center">

        {/* eyebrow */}
        <p className="text-xs uppercase tracking-[0.25em] text-gray-500 mb-4">
          Atlantic Compressor
        </p>

        {/* headline */}
        <h2 className="text-4xl md:text-5xl font-extrabold text-gray-900 leading-tight">
          Powering businesses with reliable compressed air
        </h2>

        {/* divider */}
        <div className="mx-auto mt-6 h-[2px] w-20 bg-black/10 rounded-full" />

        {/* body */}
        <p className="mt-8 text-lg md:text-xl text-gray-600 leading-relaxed max-w-3xl mx-auto">
          Atlantic Compressor is dedicated to providing high-quality compressed air solutions to
          businesses of all sizes. With a focus on reliability, efficiency, and customer satisfaction,
          we offer a wide range of products and services designed to meet your specific needs.
        </p>

      </div>
    </section>
  );
}
