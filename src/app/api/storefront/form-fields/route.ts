import { NextResponse } from "next/server";
import { STOREFRONT_API_ENDPOINT } from "@/app/lib/storefront";

// GET /api/storefront/form-fields
export async function GET(req: Request) {
  const upstream = `${STOREFRONT_API_ENDPOINT}/api/storefront/form-fields`;

  const cookie = req.headers.get("cookie") || "";
  const userAgent = req.headers.get("user-agent") || "";

  const res = await fetch(upstream, {
    method: "GET",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      Cookie: cookie,
      "User-Agent": userAgent,
    },
    cache: "no-store",
  });

  const contentType = res.headers.get("content-type") || "";
  const payload = contentType.includes("application/json")
    ? await res.json().catch(() => null)
    : await res.text().catch(() => "");

  return NextResponse.json(payload, { status: res.status });
}
