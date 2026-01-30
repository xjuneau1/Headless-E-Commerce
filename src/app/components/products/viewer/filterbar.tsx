"use client";

import { useState } from "react";
import type { CategoryNode } from "@/interfaces/CategoryNode";

export default function FilterBar({
  categories,
  showByCategory,
}: {
  categories: CategoryNode[];
  showByCategory: (id: number) => void;
}) {
  const [active, setActive] = useState<number | null>(null);

  return (
    <div
      className="
        relative w-full md:w-1/6
        p-4
        
        border-r border-black/10
        shadow-inner
        flex flex-col gap-3
      "
    >

      <h3 className="text-sm uppercase tracking-widest text-gray-500 px-2 pb-2">
        Categories
      </h3>

      <div className="flex flex-col gap-2">
        {categories.map((category) => {
          const isActive = active === category.entityId;

          return (
            <button
              key={category.entityId}
              onClick={() => {
                setActive(category.entityId);
                showByCategory(category.entityId);
              }}
              type="button"
              className={`
                relative group
                w-full text-left
                px-4 py-2 rounded-xl
                transition-all duration-200
                border
                hover:cursor-pointer
                ${
                  isActive
                    ? "border-1 border-black shadow-lg bg-gradient-to-r from-blue-500/10 via-purple-500/10 to-pink-500/10"
                    : "bg-white text-gray-800 border-black/10 hover:border-black/30"
                }
              `}
            >
              {/* hover glow */}
              <span
                className={`
                  absolute inset-0 rounded-xl opacity-0 group-hover:opacity-100 transition
                  ${
                    isActive
                      ? ""
                      : "bg-gradient-to-r from-blue-500/10 via-purple-500/10 to-pink-500/10"
                  }
                `}
              />

              <span className="relative z-10 flex items-center justify-between">
                <span className="font-medium">{category.name}</span>

                {/* little indicator dot */}
                <span
                  className={`
                    w-2 h-2 rounded-full
                    ${
                      isActive
                        ? "bg-white"
                        : "bg-black opacity-70"
                    }
                  `}
                />
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
