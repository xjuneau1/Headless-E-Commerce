import { NextResponse } from "next/server";
import { checkBigCommerceSession } from "@/app/lib/checkBigCommerceSession";

export async function GET() {
  const isLoggedIn = await checkBigCommerceSession();
  return NextResponse.json({ loggedIn: isLoggedIn });
}