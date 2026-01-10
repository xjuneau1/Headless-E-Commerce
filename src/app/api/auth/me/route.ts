import { NextResponse } from "next/server";
import jwt from "jsonwebtoken";
import { cookies } from "next/headers";

export const dynamic = "force-dynamic";


interface JWTPayload {
  userId: string;
  email: string;
  firstName: string;
  lastName: string;
  bcCustomerId: number;
}

interface BCCustomer {
  bcCustomerId: number;
  email: string;
  first_name: string;
  last_name: string;
}

export async function GET() {
  const cookieStore = await cookies();
  const token = cookieStore.get("auth_token")?.value;

  if (!token) return NextResponse.json({ user: null });

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET!) as JWTPayload;
    //customer id logs correctly
    console.log("customer ID from token:", payload.bcCustomerId)
    let bcCustomer: BCCustomer | null = null;

    if (payload.bcCustomerId) {
      console.log("Fetching BC customer with ID:", payload.bcCustomerId);
      try {
        const bcRes = await fetch(
          `${process.env.BIGCOMMERCE_API_BASE_URL}/v3/customers?id:in=${payload.bcCustomerId}`,
          {
            headers: {
              "X-Auth-Token": process.env.BIGCOMMERCE_ACCESS_TOKEN!,
              Accept: "application/json",
              "Content-Type": "application/json",
            },
          }
        );

        if (bcRes.ok) {
          const bcJson = await bcRes.json();
          const data = bcJson.data;
          //data not being logged
          console.log("Fetched BC customer data:", data);
          bcCustomer = {
            email: data.email,
            first_name: data.first_name,
            last_name: data.last_name,
            bcCustomerId: data.id,
          };
        } else {
          console.error("BigCommerce fetch failed:", await bcRes.text());
        }
      } catch (bcErr) {
        console.error("Error fetching BC customer:", bcErr);
      }
    }

    return NextResponse.json({
      user: {
        id: payload.userId,
        email: payload.email,
        firstName: payload.firstName,
        lastName: payload.lastName,
        bcCustomer,
      },
    });
  } catch (err) {
    console.error("JWT verify error:", err);
    return NextResponse.json({ user: null });
  }
}
