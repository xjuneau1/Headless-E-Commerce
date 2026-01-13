import { NextResponse } from "next/server";
async function createStorefrontToken() {
    const res = await fetch(
        `https://api.bigcommerce.com/stores/${process.env.BIGCOMMERCE_STORE_HASH}/v3/storefront/api-token`,
        {
            method: "POST",
            headers: {
                "X-Auth-Token": `${process.env.BIGCOMMERCE_ACCESS_TOKEN}`,
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                channel_id: Number(process.env.BIGCOMMERCE_CHANNEL_ID),
                expires_at: Math.floor(Date.now() / 1000) + 3600,
                resources: ["cart", "checkout"],
            }),
        }
    );

    if (!res.ok) {
        const text = await res.text();
        throw new Error(`Failed to create storefront token: ${text}`);
    }

    const json = await res.json();
    return json.data.token;
}
const GRAPHQL_ENDPOINT = `https://store-${process.env.BIGCOMMERCE_STORE_HASH}.mybigcommerce.com/graphql`;

export async function POST(req: Request) {
    try {
        const { cartEntityId } = await req.json();
        if (!cartEntityId) {
            return NextResponse.json({ error: "cartEntityId required" }, { status: 400 });
        }

        // 1️⃣ Generate storefront token
        const storefrontToken = await createStorefrontToken();

        // 2️⃣ Call GraphQL checkout redirect mutation
        const res = await fetch(GRAPHQL_ENDPOINT, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${storefrontToken}`,
            },
            body: JSON.stringify({
                query: `
                    mutation CreateCartRedirectUrls($cartEntityId: String!) {
                        cart {
                            createCartRedirectUrls(input: { cartEntityId: $cartEntityId }) {
                                redirectUrls {
                                    redirectedCheckoutUrl
                                }
                                errors {
                                    __typename
                                    ... on Error {
                                        message
                                    }
                                    ... on NotFoundError {
                                        message
                                    }
                                }
                            }
                        }
                    }

                `,
                variables: { cartEntityId },
            }),
        });

        const json = await res.json();

        
        const payload = json?.data?.cart?.createCartRedirectUrls;

        if (!res.ok || payload?.errors?.length) {
            return NextResponse.json(
                { error: "Checkout creation failed", details: payload?.errors },
                { status: 500 }
            );
        }

        return NextResponse.json({
            checkoutUrl: payload.redirectUrls.redirectedCheckoutUrl,
        });

    } catch (err) {
        console.error(err);
        return NextResponse.json({ error: "Server error" }, { status: 500 });
    }
}
