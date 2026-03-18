"use client";

import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";

export default function CheckoutPageClient() {
    const params = useSearchParams();
    const checkoutId = useMemo(() => params.get("checkoutId"), [params]);

    const [error, setError] = useState<string | null>(null);
    const [snapshot, setSnapshot] = useState<any>(null);

    useEffect(() => {
        async function loadCheckout() {
            try {
                const res = await fetch(`/api/cart/checkout`, {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({ checkoutId }),
                })
                if (!res.ok) throw new Error(`Failed to fetch checkout: ${res.statusText}`);
                const data = await res.json();
                setSnapshot(data);
                console.log("Checkout data loaded:", snapshot);
            }
            catch (error) {
                console.error("Checkout fetch error:", error);
                setError("Failed to load checkout");
            }
        }
        loadCheckout();
        

        
        
        
        
        
        

        
        

        
        
        
        
        
        
        
        
        
        
        
        
        
        

        

        
        
        
        
        
        

        

        
        
        
        
        
    }, [checkoutId]);

    if (error) return <div className="p-8">Checkout error: {error}</div>;

    return (
        <div className="p-8">
            <h1 className="text-2xl font-bold mb-4">Checkout</h1>
            {!snapshot ? (
                <p>Loading checkout…</p>
            ) : (
                <pre className="text-xs bg-gray-100 p-4 rounded overflow-auto">
                    {JSON.stringify(snapshot, null, 2)}
                </pre>
            )}
        </div>
    );
}
