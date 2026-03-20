"use client";

import { useState } from "react";

type BrandAdWireframeProps = {
  brandName?: string | null;
  productName: string;
};

const BENEFITS = [
  {
    title: "Proven Reliability",
    detail: "Built for daily industrial duty with consistent performance.",
  },
  {
    title: "Service-Friendly Design",
    detail: "Straightforward maintenance helps reduce downtime and labor.",
  },
  {
    title: "Efficiency Focus",
    detail: "Engineered to support lower operating costs over time.",
  },
];

export default function BrandAdWireframe({ brandName, productName }: BrandAdWireframeProps) {
  const [activeBenefit, setActiveBenefit] = useState(0);

  const safeBrand = (brandName ?? "Featured Brand").trim() || "Featured Brand";
  const selected = BENEFITS[activeBenefit] ?? BENEFITS[0];

  return (
    <section className="rounded-2xl border border-[#1E3A5F]/15 bg-white/92 p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="mt-2 text-lg font-semibold text-[#0F1C2D]">{safeBrand}</h3>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-3">
        {BENEFITS.map((item, idx) => {
          const active = idx === activeBenefit;
          return (
            <button
              key={item.title}
              type="button"
              onClick={() => setActiveBenefit(idx)}
              className={`rounded-xl border px-3 py-2.5 text-left transition hover:cursor-pointer ${
                active
                  ? "border-[#1E3A5F]/30 bg-[#1E3A5F]/10"
                  : "border-[#1E3A5F]/14 bg-white hover:border-[#1E3A5F]/25 hover:bg-[#F7FAFF]"
              }`}
            >
              <div className="text-sm font-semibold text-[#102236]">{item.title}</div>
            </button>
          );
        })}
      </div>

      <div className="mt-4 rounded-2xl border border-[#1E3A5F]/25 bg-[#F8FBFF] p-4">
        <p className="text-base font-semibold text-[#132A42]">{selected.title}</p>
        <p className="mt-2 text-sm text-[#2A425A]">{selected.detail}</p>
      </div>
    </section>
  );
}