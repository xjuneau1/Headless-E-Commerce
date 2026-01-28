import { NextResponse } from "next/server";
import { STOREFRONT_API_ENDPOINT } from "../../../lib/storefront";
export async function POST(req: Request) {
    
    try {
        const {checkoutId} = await req.json();

        if (!checkoutId) throw new Error("No cart ID found in local storage");
        
        const res = await fetch(`${STOREFRONT_API_ENDPOINT}/api/storefront/checkouts/${checkoutId}`,{
            method: "GET",
            headers: {
                "Accept": "application/json",
                "Content-Type": "application/json",
            },
        });

        if (!res.ok) throw new Error(`Failed to fetch checkout: ${res.statusText}`);

        const data = await res.json();

        return NextResponse.json(data);
        } catch (error) {
            console.error("Checkout fetch error:", error);
            return NextResponse.json(
                { error: "Failed to load checkout" },
                { status: 500 }
            );
        }

    }