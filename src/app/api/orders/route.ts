// app/api/orders/route.ts
import { NextResponse } from "next/server";
import axios, { AxiosError } from "axios";

export async function GET() {
  try {
    const storeHash = process.env.BIGCOMMERCE_STORE_HASH;
    const accessToken = process.env.BIGCOMMERCE_ACCESS_TOKEN;

    if (!storeHash || !accessToken) {
      return NextResponse.json(
        { error: "Missing BigCommerce environment variables" },
        { status: 500 }
      );
    }

    const ordersUrl = `https://api.bigcommerce.com/stores/${storeHash}/v2/orders`;

    const { data } = await axios.get(ordersUrl, {
      headers: {
        "X-Auth-Token": accessToken,
        Accept: "application/json",
      },
      params: {
        limit: 20
      },
    });

    return NextResponse.json(data);
  } catch (err: unknown) {
    const error = err as AxiosError;
    console.error("Error fetching orders:", error.response?.data || error.message);
    return NextResponse.json(
      { error: "Failed to fetch orders" },
      { status: 500 }
    );
  }
}
