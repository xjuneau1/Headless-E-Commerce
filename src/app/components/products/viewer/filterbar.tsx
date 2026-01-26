"use client";

import type { CategoryNode } from "@/interfaces/CategoryNode";

export default function FilterBar({
  categories,
  showByCategory,
}: {
  categories: CategoryNode[];
  showByCategory: (id: number) => void;
}) {

  return (
    <div className="flex flex-col w-full md:w-1/6 border-r border-t border-l rounded-lg p-4">
      {categories.map((category) => (
        <div key={category.entityId} className="mb-2">
          <button
            onClick={() => showByCategory(category.entityId)}
            className="w-full text-left px-4 py-2 bg-gray-200 rounded hover:bg-gray-300"
            type="button"
          >
            {category.name}
          </button>
        </div>
      ))}
    </div>
  );
}
