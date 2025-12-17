import { NextResponse } from "next/server";

export async function POST() {
  try {
    const response = await fetch(
      `${process.env.BIGCOMMERCE_API_BASE_URL}/v3/carts`,
      {
        method: "POST",
        headers: {
          "X-Auth-Token": process.env.BIGCOMMERCE_ACCESS_TOKEN!,
          "X-Auth-Client": process.env.BIGCOMMERCE_CLIENT_ID!,
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          line_items: [],
        }),
      }
    );

    const data = await response.json();

    if (!response.ok) {
      console.error("BC CREATE CART ERROR:", data);
      return NextResponse.json({ error: data }, { status: response.status });
    }

    return NextResponse.json(data);
  } catch (err: unknown) {
    console.error("Unexpected ADD ITEM ERROR:", err);

    const message =
      err instanceof Error
        ? err.message
        : typeof err === "string"
          ? err
          : "Unknown error";

    return NextResponse.json({ error: message }, { status: 500 });
  }
}