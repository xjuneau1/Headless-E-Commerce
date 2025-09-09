export default function TopBanner() {
    return (
        <>
            <div className="flex flex-col items-center font-bold bg-[#F5F7FA] p-2 shadow-md">
                <div className="flex flex-row flex-wrap items-center justify-center">
                    <a className="mx-4 text-sm text-[#0F828C]" href="tel:4078451927">407-845-1927</a>
                    <a className="mx-4 text-sm text-[#0F828C]" href="mailto:sales@atlanticcompressor.com">sales@atlanticcompressor.com</a>
                </div>
                <div className="my-4 text-xl text-center">Most orders ship Same Day!</div>
            </div>
        </>
    )
}