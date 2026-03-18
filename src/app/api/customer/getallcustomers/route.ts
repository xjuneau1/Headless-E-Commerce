import { NextResponse } from "next/server";
export async function GET() {
    const res = await fetch(`${process.env.BIGCOMMERCE_API_BASE_URL}/v3/customers`, {
        method: "GET",
        headers: {
            "X-Auth-Token": process.env.BIGCOMMERCE_ACCESS_TOKEN!,
            Accept: "application/json",
        },
    });
    const json = await res.json();
    return NextResponse.json({ customers: json.data });
}
