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
            `${process.env.BIGCOMMERCE_API_BASE_URL}/v3/customers/addresses?customer_id:in=${bcCustomerId}`,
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
export async function DELETE(req: Request) {
    try {
        const cookieStore = await cookies();
        const token = cookieStore.get("auth_token")?.value;

        if (!token) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        jwt.verify(token, process.env.JWT_SECRET!);

        const { addressId } = await req.json();

        if (!addressId) {
            return NextResponse.json({ error: "Missing address ID" }, { status: 400 });
        }

        const res = await fetch(
            `${process.env.BIGCOMMERCE_API_BASE_URL}/v3/customers/addresses?id:in=${addressId}`,
            {
                method: "DELETE",
                headers: {
                    "X-Auth-Token": process.env.BIGCOMMERCE_ACCESS_TOKEN!,
                    Accept: "application/json",
                },
            }
        );
        
        if (res.status === 204) {
            return NextResponse.json({ success: true });
        }

        const text = await res.text();
        let data;
        try {
            data = text ? JSON.parse(text) : null;
        } catch {
            data = text;
        }

        return NextResponse.json(
            { error: data || "Failed to delete address" },
            { status: res.status }
        );
    } catch (err) {
        console.error("ADDRESS DELETE ERROR:", err);
        return NextResponse.json(
            { error: "Server error deleting address" },
            { status: 500 }
        );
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
                body: JSON.stringify([
                    {
                        customer_id: bcCustomerId,
                        first_name: body.firstName,
                        last_name: body.lastName,
                        address1: body.address1,
                        city: body.city,
                        state_or_province: body.state,
                        postal_code: body.zip,
                        country_code: body.country,
                        phone: body.phone,
                        address_type: "residential",
                    },
                ]),
            }
        );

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
