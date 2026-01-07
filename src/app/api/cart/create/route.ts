import { NextResponse } from "next/server";
import jwt from "jsonwebtoken";
import { cookies } from "next/headers";

export async function POST() {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get("auth_token")?.value;

    let customerId: number | undefined;

    if (token) {
      const payload: any = jwt.verify(token, process.env.JWT_SECRET!);
      customerId = payload.bcCustomerId;
    }

    const response = await fetch(
      `${process.env.BIGCOMMERCE_API_BASE_URL}/v3/carts`,
      {
        method: "POST",
        headers: {
          "X-Auth-Token": process.env.BIGCOMMERCE_ACCESS_TOKEN!,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          customer_id: customerId,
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
  } catch (err) {
    console.error("CREATE CART ERROR:", err);
    return NextResponse.json(
      { error: "Failed to create cart" },
      { status: 500 }
    );
  }
}
