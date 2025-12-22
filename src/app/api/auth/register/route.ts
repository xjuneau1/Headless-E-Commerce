import { NextResponse } from "next/server";
import jwt from "jsonwebtoken";
import { v4 as uuidv4 } from "uuid";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { first_name, last_name, email, password } = body;

    if (!first_name || !last_name || !email || !password) {
      return NextResponse.json(
        { error: "Missing registration fields" },
        { status: 400 }
      );
    }

    /* ---------------------------
       1. Create BC customer
    ---------------------------- */
    const bcCreateRes = await fetch(
      `https://api.bigcommerce.com/stores/${process.env.BIGCOMMERCE_STORE_HASH}/v3/customers`,
      {
        method: "POST",
        headers: {
          "X-Auth-Token": process.env.BIGCOMMERCE_ACCESS_TOKEN!,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify([
          {
            email,
            first_name,
            last_name,
            authentication: {
              force_password_reset: false,
              new_password: password,
            },
          },
        ]),
      }
    );

    const bcCreateJson = await bcCreateRes.json();

    if (!bcCreateRes.ok || !Array.isArray(bcCreateJson.data)) {
      console.error("BC customer create failed:", bcCreateJson);
      return NextResponse.json(
        { error: "Failed creating BC customer" },
        { status: 400 }
      );
    }

    const customer = bcCreateJson.data[0];

    /* ---------------------------
       2. Create BC login token
    ---------------------------- */
    const loginPayload = {
      iss: process.env.BIGCOMMERCE_CLIENT_ID!,
      iat: Math.floor(Date.now() / 1000),
      jti: uuidv4(),
      operation: "customer_login",
      store_hash: process.env.BIGCOMMERCE_STORE_HASH!,
      customer_id: customer.id,
    };

    const bcLoginJwt = jwt.sign(
      loginPayload,
      process.env.BIGCOMMERCE_CLIENT_SECRET!,
      {
        algorithm: "HS256",
        expiresIn: 30,
      }
    );

    const bcLoginUrl = `https://${process.env.BIGCOMMERCE_STORE_HASH}.mybigcommerce.com/login/token/${bcLoginJwt}`;

    /* ---------------------------
       3. Create YOUR app JWT
    ---------------------------- */
    const appJwt = jwt.sign(
      {
        customer_id: customer.id,
        email,
        first_name,
        last_name,
      },
      process.env.JWT_SECRET!,
      { expiresIn: "7d" }
    );

    /* ---------------------------
       4. Redirect to homepage
    ---------------------------- */
    const siteUrl =
      process.env.NEXT_PUBLIC_SITE_URL ||
      `https://${req.headers.get("host")}`;

    const res = NextResponse.redirect(`${siteUrl}/`, { status: 302 });

    res.cookies.set({
      name: "auth_token",
      value: appJwt,
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });

    /* ---------------------------
       5. ALSO log into BigCommerce
    ---------------------------- */
    res.headers.set("Location", bcLoginUrl);

    return res;
  } catch (err) {
    console.error("Registration error:", err);
    return NextResponse.json(
      { error: "Server error during registration" },
      { status: 500 }
    );
  }
}
