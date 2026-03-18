import { NextResponse } from "next/server";

export async function POST(req: Request) {
  const { cartId } = await req.json();
  if (!cartId) return NextResponse.json({ error: "Missing cartId" }, { status: 400 });

  
  const res = await fetch(
    `${process.env.BIGCOMMERCE_API_BASE_URL}/v3/carts/${cartId}/redirect_urls`,
    {
      method: "POST",
      headers: {
        "X-Auth-Token": process.env.BIGCOMMERCE_ACCESS_TOKEN!,
        "Content-Type": "application/json",
        "Accept": "application/json",
      },
    }
  );

  if (!res.ok) {
    const text = await res.text();
    return NextResponse.json({ error: "Failed to create redirect url", details: text }, { status: 500 });
  }

  const data = await res.json();
  console.log(data)
  
  return NextResponse.json({ redirectUrls: data.data ?? data });
}
