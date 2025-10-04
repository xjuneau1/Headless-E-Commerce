export default function Featured() {
    return (
        <>
            <div className="flex items-center justify-center w-full rounded shadow-md p-4">
                <div className="flex items-center justify-center w-1/3 border mx-auto">test</div>
                <div className="grid grid-cols-2 gap-4 mx-auto">
                    <div className="w-full border">1</div>
                    <div className="w-full border">2</div>
                    <div className="w-full border">3</div>
                    <div className="w-full border">4</div>
                </div>
            </div>
        </>
    )
}