import type { NextApiRequest, NextApiResponse } from "next";
import jwt from "jsonwebtoken";
import cookie from "cookie";

const BC_CUSTOMER_LOGIN_URL = `https://api.bigcommerce.com/stores/${process.env.BIGCOMMERCE_STORE_HASH}/v3/customers/login`;

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ error: "Email and password required" });

  try {
    // BigCommerce login API
    const response = await fetch(BC_CUSTOMER_LOGIN_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Auth-Token": process.env.BIGCOMMERCE_STORE_API_TOKEN!,
        "Accept": "application/json",
      },
      body: JSON.stringify({ email, password }),
    });

    const data = await response.json();

    if (!response.ok) {
      return res.status(401).json({ error: data.title || "Invalid credentials" });
    }

    // Create a secure JWT to persist in a cookie
    const token = jwt.sign(
      {
        id: data.data.id,
        email: data.data.email,
        first_name: data.data.first_name,
        last_name: data.data.last_name,
      },
      process.env.JWT_SECRET!,
      { expiresIn: "1h" }
    );

    // Set HTTP-only cookie
    res.setHeader("Set-Cookie", cookie.serialize("auth_token", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 3600,
    }));

    return res.status(200).json({ success: true, user: { email: data.data.email, first_name: data.data.first_name, last_name: data.data.last_name } });
  } catch (err) {
    console.error("Login error:", err);
    return res.status(500).json({ error: "Server error" });
  }
}
