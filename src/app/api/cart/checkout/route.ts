import { NextResponse } from "next/server";

export async function POST(req: Request) {
    try {
        const { cartId } = await req.json();

        if (!cartId) {
            return NextResponse.json({ error: "cartId required" }, { status: 400 });
        }

        const res = await fetch(`${process.env.BIGCOMMERCE_API_BASE_URL}/v3/checkouts`, {
            method: "POST",
            headers: {
                "X-Auth-Token": process.env.BIGCOMMERCE_ACCESS_TOKEN!,
                "Content-Type": "application/json",
                Accept: "application/json",
            },
            body: JSON.stringify({ cart_id: cartId }),
        });

        const text = await res.text();
        console.log("BC checkout raw response:", text);

        let data;
        try {
            data = JSON.parse(text);
        } catch (err) {
            console.error("Failed to parse BC checkout response as JSON:", err);
            return NextResponse.json({ error: "BC response invalid JSON", raw: text }, { status: 500 });
        }



        if (!res.ok) {
            console.error("Checkout creation failed:", data);
            return NextResponse.json({ error: "Failed to create checkout" }, { status: 500 });
        }

        // BigCommerce returns checkout URL
        const checkoutUrl = data?.data?.checkout_url;

        if (!checkoutUrl) {
            return NextResponse.json({ error: "No checkout URL returned" }, { status: 500 });
        }

        return NextResponse.json({ checkoutUrl });
    } catch (err) {
        console.error(err);
        return NextResponse.json({ error: "Server error creating checkout" }, { status: 500 });
    }
}
