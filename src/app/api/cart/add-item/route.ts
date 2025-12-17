import { NextResponse } from "next/server";

export async function POST(req: Request) {
  try {

    let body;
    try {
      body = await req.json();
    } catch (err) {
      console.error("❌ Failed to parse JSON body:", err);
      return NextResponse.json(
        { error: "Invalid JSON body" },
        { status: 400 }
      );
    }

    const { cartId, productId, quantity, variantId } = body;

    if (!cartId || !productId || !quantity) {
      console.error("❌ Missing fields:", { cartId, productId, quantity });
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 }
      );
    }

    const url = `${process.env.BIGCOMMERCE_API_BASE_URL}/v3/carts/${cartId}/items`;
    console.log("🌐 Fetching BC URL:", url);

    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        "X-Auth-Token": process.env.BIGCOMMERCE_ACCESS_TOKEN!,
        "X-Auth-Client": process.env.BIGCOMMERCE_CLIENT_ID!,
      },
      body: JSON.stringify({
        line_items: [
          {
            product_id: productId,
            quantity,
            ...(variantId ? { variant_id: variantId } : {}),
          },
        ],
      }),
    });

    const text = await response.text();

    let json;
    try {
      json = JSON.parse(text);
    } catch {
      console.error("❌ BC returned non-JSON:", text);
      return NextResponse.json(
        { error: "Non-JSON response from BigCommerce", raw: text },
        { status: 500 }
      );
    }

    return NextResponse.json(json, { status: response.status });
  } catch (err: unknown) {
    console.error("Unexpected ADD ITEM ERROR:", err);

    // Extract message safely
    const message =
      err instanceof Error
        ? err.message
        : typeof err === "string"
          ? err
          : "Unknown error";
    
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
