import { NextResponse } from "next/server";
import axios from "axios";
import { AxiosError } from "axios";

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

        const apiUrl = `https://api.bigcommerce.com/stores/${storeHash}/v3/catalog/categories`;

        const { data } = await axios.get(apiUrl, {
            headers: {
                "X-Auth-Token": accessToken,
                Accept: "application/json",
            },
        });

        return NextResponse.json(data);
    } catch (err: unknown) {
        const error = err as AxiosError;
        console.error("Error fetching categories:", error.response?.data || error.message);
        return NextResponse.json(
            { error: "Failed to fetch categories" },
            { status: 500 }
        );
    }
}