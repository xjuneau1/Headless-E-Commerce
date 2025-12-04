import { NextResponse } from "next/server";

export async function POST(req: Request) {
  try {
    const { cartId, lineItemId, quantity } = await req.json();

    if (!cartId || !lineItemId || !quantity) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 }
      );
    }

    const response = await fetch(
      `${process.env.BIGCOMMERCE_API_BASE_URL}/v3/carts/${cartId}/items`,
      {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          "X-Auth-Token": process.env.BIGCOMMERCE_ACCESS_TOKEN!,
        },
        body: JSON.stringify({
          line_items: [{ id: lineItemId, quantity }],
        }),
      }
    );

    const text = await response.text();
    console.log("RAW BC UPDATE ITEM RESPONSE:", text);

    let json;
    try {
      json = JSON.parse(text);
    } catch (err) {
      return NextResponse.json(
        { error: "Non-JSON response from BigCommerce", raw: text },
        { status: 500 }
      );
    }

    return NextResponse.json(json, { status: response.status });

  } catch (err) {
    console.error("UPDATE ITEM ERROR:", err);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}


export async function PUT(req: Request) {
  try {
    const { cartId, lineItemId, quantity, product_id, variant_id } = await req.json();

    if (!cartId || !lineItemId || quantity == null || !product_id) {
      return NextResponse.json(
        { error: "Missing required fields: cartId, lineItemId, quantity, product_id" },
        { status: 400 }
      );
    }

    const response = await fetch(
      `${process.env.BIGCOMMERCE_API_BASE_URL}/v3/carts/${cartId}/items/${lineItemId}`,
      {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          "X-Auth-Token": process.env.BIGCOMMERCE_ACCESS_TOKEN!,
        },
        body: JSON.stringify({
          line_item: {
            quantity: Number(quantity),
            product_id,
            variant_id: variant_id || undefined,
          }
        }),
      }
    );

    const text = await response.text();
    let json;
    try {
      json = JSON.parse(text);
    } catch {
      return NextResponse.json(
        { error: "Non-JSON response from BigCommerce", raw: text },
        { status: 500 }
      );
    }

    if (!response.ok) {
      console.error("BC UPDATE LINE ITEM ERROR:", json);
      return NextResponse.json(
        { error: "Failed to update line item", details: json },
        { status: response.status }
      );
    }

    return NextResponse.json(json, { status: response.status });
  } catch (err: any) {
    console.error("UPDATE ITEM ERROR:", err);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}