import { NextResponse } from "next/server";
import jwt from "jsonwebtoken";
import { v4 as uuidv4 } from "uuid";

export async function POST(req: Request) {
  const body = await req.json();
  const { email, password } = body;

  if (!email || !password) {
    return NextResponse.json({ error: "Email and password required" }, { status: 400 });
  }

  const findRes = await fetch(
    `https://api.bigcommerce.com/stores/${process.env.BIGCOMMERCE_STORE_HASH}/v3/customers?email=${encodeURIComponent(email)}`,
    {
      headers: {
        "X-Auth-Token": process.env.BIGCOMMERCE_API_TOKEN!,
        Accept: "application/json",
      },
    }
  );

  const findJson = await findRes.json();

  const customer = Array.isArray(findJson.data) && findJson.data[0];
  if (!customer) {
    return NextResponse.json({ error: "Account not found" }, { status: 404 });
  }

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
    { customer_id: customer.id, email: customer.email, first_name: customer.first_name, last_name: customer.last_name },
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
