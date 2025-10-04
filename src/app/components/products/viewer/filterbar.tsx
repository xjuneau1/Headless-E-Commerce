"use client"
export default function FilterBar({ categories, showByCategory }: { categories: any, showByCategory: any }) {
    return (
        <div className="w-full md:w-1/2 border-b md:border-r p-4">
            {categories?.data?.map((category: any) => (
                <div key={category.id} className="mb-2">
                    <button onClick={()=> showByCategory(category.id)} className="w-full text-left px-4 py-2 bg-gray-200 rounded hover:bg-gray-300">   
                        {category.name}
                    </button>
                </div>
            ))}
        </div>
    )
}