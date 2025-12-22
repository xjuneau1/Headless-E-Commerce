import { NextResponse } from "next/server";
import jwt from "jsonwebtoken";
import { v4 as uuidv4 } from "uuid";

export async function POST(req: Request) {
  const body = await req.json();
  const { first_name, last_name, email, password } = body;

  if (!first_name || !last_name || !email || !password) {
    return NextResponse.json({ error: "Missing registration fields" }, { status: 400 });
  }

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
          authentication: { force_password_reset: false, new_password: password }
        }
      ]),
    }
  );

  const bcCreateJson = await bcCreateRes.json();
  console.log("BC Response status:", bcCreateRes.status);
  console.log("BC Response body:", JSON.stringify(bcCreateJson, null, 2));
  if (!bcCreateRes.ok || !Array.isArray(bcCreateJson.data)) {
    return NextResponse.json({ error: "Failed creating BC customer" }, { status: 400 });
  }

  const customer = bcCreateJson.data[0];

  const loginPayload = {
    iss: process.env.BIGCOMMERCE_CLIENT_ID!,
    iat: Math.floor(Date.now() / 1000),
    jti: uuidv4(),
    operation: "customer_login",
    store_hash: process.env.BIGCOMMERCE_STORE_HASH!,
    customer_id: customer.id,
  };

  const loginJwt = jwt.sign(loginPayload, process.env.BIGCOMMERCE_CLIENT_SECRET!, {
    algorithm: "HS256",
    expiresIn: 30,
  });

  const loginUrl = `https://${process.env.BIGCOMMERCE_STORE_HASH}.mybigcommerce.com/login/token/${loginJwt}`;

  const token = jwt.sign(
    { customer_id: customer.id, email, first_name, last_name },
    process.env.JWT_SECRET!,
    { expiresIn: "7d" }
  );

  const res = NextResponse.json({ success: true });
  res.cookies.set({
    name: "auth_token",
    value: token,
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });

  res.headers.set("Location", loginUrl);
  return res;
}
