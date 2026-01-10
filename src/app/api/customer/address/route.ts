import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import jwt from "jsonwebtoken";

export async function GET() {
    try {
        const cookieStore = await cookies();
        const token = cookieStore.get("auth_token")?.value;

        if (!token) return NextResponse.json({ addresses: [] });

        let payload: any;
        try {
            payload = jwt.verify(token, process.env.JWT_SECRET!);
            
        } catch {
            return NextResponse.json({ addresses: [] });
        }
        
        const bcCustomerId = payload.bcCustomerId;
        if (!bcCustomerId) return NextResponse.json({ addresses: [] });

        const res = await fetch(
            `${process.env.BIGCOMMERCE_API_BASE_URL}/v3/customers/${bcCustomerId}/addresses`,
            {
                headers: {
                    "X-Auth-Token": process.env.BIGCOMMERCE_ACCESS_TOKEN!,
                    Accept: "application/json",
                },
            }
        );

        // BigCommerce might return text instead of JSON if something is wrong
        const text = await res.text();
        let data;
        try {
            data = text ? JSON.parse(text) : { data: [] };
        } catch {
            console.error("Failed to parse BC addresses response:", text);
            return NextResponse.json({ addresses: [] });
        }

        return NextResponse.json({
            addresses: Array.isArray(data?.data) ? data.data : [],
        });
    } catch (err) {
        console.error("ADDRESS GET ERROR:", err);
        return NextResponse.json({ addresses: [] });
    }
}

export async function POST(req: Request) {
    try {
        const cookieStore = await cookies();
        const token = cookieStore.get("auth_token")?.value;

        if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

        const payload: any = jwt.verify(token, process.env.JWT_SECRET!);
        const bcCustomerId = payload.bcCustomerId;

        if (!bcCustomerId) return NextResponse.json({ error: "Missing BC customer ID" }, { status: 400 });

        const body = await req.json();

        const res = await fetch(
            `${process.env.BIGCOMMERCE_API_BASE_URL}/v3/customers/addresses`,
            {
                method: "POST",
                headers: {
                    "X-Auth-Token": process.env.BIGCOMMERCE_ACCESS_TOKEN!,
                    "Content-Type": "application/json",
                    Accept: "application/json",
                },
                body: `
                    [
                        {
                            "first_name":${body.first_name},
                            "last_name":${body.last_name},
                            "address1":${body.address1},
                            "address2":${body.address2},
                            "state_or_province":${body.state},
                            "postal_code":${body.zip},
                            "country_code":${body.country},
                            "phone":${body.phone},
                            "address_type":${body.address_type},
                            "customer_id":${bcCustomerId},
                        }
                    ]
                      `,
            }
        );
        // body: JSON.stringify({
                //     customer_id: bcCustomerId,
                //     first_name: body.firstName,
                //     last_name: body.lastName,
                //     address1: body.address1,
                //     city: body.city,
                //     state_or_province: body.state,
                //     postal_code: body.zip,
                //     country_code: body.country,
                //     phone: body.phone,
                // }),
        const text = await res.text();
        let data;
        try {
            data = text ? JSON.parse(text) : null;
        } catch {
            console.error("Failed to parse BC address POST response:", text);
            return NextResponse.json({ error: "BC response invalid JSON", raw: text }, { status: 500 });
        }

        if (!res.ok) {
            return NextResponse.json({ error: data }, { status: res.status });
        }

        return NextResponse.json({ success: true, address: data?.data ?? null });
    } catch (err) {
        console.error("ADDRESS POST ERROR:", err);
        return NextResponse.json({ error: "Server error creating address" }, { status: 500 });
    }
}
