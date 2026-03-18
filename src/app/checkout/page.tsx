import { Suspense } from "react";
import { cookies } from "next/headers"
import CheckoutPageClient from "../components/checkout/CheckoutPageClient";
export default function Checkout(){

    return (
        <>
            <Suspense fallback={<div className="p-8">Loading checkout...</div>}>
                <CheckoutPageClient />
            </Suspense>
        </>
    )
}
