import { NextResponse } from "next/server";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const cartId = url.searchParams.get("cartId");

  if (!cartId) return NextResponse.json({ error: "cartId missing" }, { status: 400 });

  try {
    const response = await fetch(
      `${process.env.BIGCOMMERCE_API_BASE_URL}/v3/carts/${cartId}`,
      {
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          "X-Auth-Token": process.env.BIGCOMMERCE_ACCESS_TOKEN!,
        },
      }
    );

    const data = await response.json();
    return NextResponse.json(data, { status: response.status });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Failed to fetch cart" }, { status: 500 });
  }
}
