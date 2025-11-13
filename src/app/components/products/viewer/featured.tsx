export default function Featured({ featured }: any) {
    if (!featured || featured.length === 0) return null;


    let leftColumn: any[] = [];
    let rightColumn: any[] = [];

    if (featured.length >= 3) {

        const indices = [...Array(featured.length).keys()];
        indices.sort(() => Math.random() - 0.5);


        leftColumn = [featured[indices[0]], featured[indices[1]]];


        const remaining = featured.filter((p: any) => !leftColumn.includes(p));
        rightColumn = [remaining[Math.floor(Math.random() * remaining.length)]];
    }
    return (
        <>

            {featured.length === 1 && (
                <div className="flex flex-col md:flex-row p-4 justify-center">
                    {featured.map((product: any) => (
                        <FeaturedCard key={product.id} product={product} size="small" />
                    ))}
                </div>
            )}


            {featured.length > 1 && featured.length < 3 && ( 
                    <div className="flex flex-col md:flex-row p-4 gap-8 justify-center">
                        {featured.map((product: any) => (
                            <FeaturedCard key={product.id} product={product} size="small" />
                        ))}
                    </div>
            )}

            {featured.length >= 3 && (
                <div className="flex flex-col justify-center md:flex-row gap-8 p-6 w-full mx-auto">
                    <div className="flex flex-col w-full md:w-1/3 gap-6">
                        {leftColumn.map((product: any) => (
                            <FeaturedCard key={product.id} product={product} size="small" />
                        ))}
                    </div>
                    <div className="flex w-full md:w-1/2 justify-center items-center">
                        {rightColumn.map((product: any) => (
                            <FeaturedCard key={product.id} product={product} size="large" />
                        ))}
                    </div>
                </div>
            )}
        </>
    );
}


function FeaturedCard({ product, size }: { product: any; size: "small" | "large" }) {
    const imgSize = size === "small" ? 200 : 300;
    const padding = size === "small" ? "p-6" : "p-8";
    const textSize = size === "small" ? "text-lg" : "text-2xl";

    return (
        <div
            className={`flex flex-col items-center justify-between border rounded-2xl ${padding} shadow-sm bg-white hover:shadow-md transition-shadow w-full h-full`}
        >
            <h2 className={`${textSize} text-center font-semibold`}>{product.name}</h2>
            {product.images && product.images.length > 0 ? (
                <img
                    width={imgSize}
                    height={imgSize}
                    src={product.images[0].url_thumbnail}
                    alt={product.name}
                    className="mt-4 rounded-lg object-contain"
                />
            ) : (
                <div
                    className={`w-[${imgSize}px] h-[${imgSize}px] mt-4 rounded-lg bg-gray-200 flex items-center justify-center text-sm text-gray-500 overflow-hidden`}
                >
                    No image
                </div>
            )}
            <p className="mt-3 text-gray-600">${product.price.toFixed(2)}</p>
            <div className="text-gray-500">Add to Cart</div>
        </div>
    );
}
