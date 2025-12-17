import { NextResponse } from "next/server";
import axios from "axios";
import { AxiosError } from "axios";

export async function GET(req: Request) {
  try {
    const storeHash = process.env.BIGCOMMERCE_STORE_HASH;
    const accessToken = process.env.BIGCOMMERCE_ACCESS_TOKEN;
    const clientId = process.env.BIGCOMMERCE_CLIENT_ID;

    if (!storeHash || !accessToken) {
      return NextResponse.json(
        { error: "BigCommerce environment variables are missing" },
        { status: 500 }
      );
    }

    const { searchParams } = new URL(req.url);

    // Query Params
    const keyword = searchParams.get("keyword") || "";
    const category = searchParams.get("category") || "";
    const minPrice = searchParams.get("min_price") || "";
    const maxPrice = searchParams.get("max_price") || "";
    const page = searchParams.get("page") || "1";
    const limit = searchParams.get("limit") || "12";

    const params: Record<string, string> = {
      include: "images,variants",   // <-- UPDATED LINE
      page,
      limit,
    };

    if (keyword) params["keyword"] = keyword;
    if (category) params["category"] = category;
    if (minPrice) params["price:min"] = minPrice;
    if (maxPrice) params["price:max"] = maxPrice;

    const apiUrl = `https://api.bigcommerce.com/stores/${storeHash}/v3/catalog/products`;

    const { data } = await axios.get(apiUrl, {
      headers: {
        "X-Auth-Token": accessToken,
        "X-Auth-Client": clientId || "",
        "Accept": "application/json",
      },
      params,
    });

    return NextResponse.json(data);
  } catch (err: unknown) {
    const error = err as AxiosError;
    console.error("Error fetching products:", error.response?.data || error.message);
    return NextResponse.json(
      { error: "Failed to fetch products" },
      { status: 500 }
    );
  }
}
