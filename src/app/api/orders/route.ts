import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import jwt from "jsonwebtoken";
export async function GET() {
  const cookieStore = await cookies()
  const token = cookieStore.get("auth_token")?.value;
  if (!token) return NextResponse.json({ orders: [] });

  try {
    const payload: any = jwt.verify(token, process.env.JWT_SECRET!);
    const bcCustomerId = payload.bcCustomerId;
    if (!bcCustomerId) return NextResponse.json({ orders: [] });

    const res = await fetch(
      `${process.env.BIGCOMMERCE_API_BASE_URL}/v2/orders?customer_id=${bcCustomerId}&sort=date_created:desc`,
      {
        headers: {
          "X-Auth-Token": process.env.BIGCOMMERCE_ACCESS_TOKEN!,
          Accept: "application/json",
        },
      }
    );

    const orders = await res.json();
    return NextResponse.json({ orders });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ orders: [] });
  }
}
