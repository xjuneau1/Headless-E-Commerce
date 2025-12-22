import type { NextApiRequest, NextApiResponse } from "next";
import jwt from "jsonwebtoken";
import cookie from "cookie";

const BC_CUSTOMER_CREATE_URL = `https://api.bigcommerce.com/stores/${process.env.BIGCOMMERCE_STORE_HASH}/v3/customers`;

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const { email, password, first_name, last_name } = req.body;
  if (!email || !password || !first_name || !last_name) {
    return res.status(400).json({ error: "All fields are required" });
  }

  try {
    const response = await fetch(BC_CUSTOMER_CREATE_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Auth-Token": process.env.BIGCOMMERCE_STORE_API_TOKEN!,
        "Accept": "application/json",
      },
      body: JSON.stringify({
        email,
        password,
        first_name,
        last_name,
        accepts_marketing: false
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      return res.status(400).json({ error: data.title || "Registration failed" });
    }

    // Auto-login after registration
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

    res.setHeader("Set-Cookie", cookie.serialize("auth_token", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 3600,
    }));

    return res.status(200).json({ success: true, user: { email: data.data.email, first_name: data.data.first_name, last_name: data.data.last_name } });
  } catch (err) {
    console.error("Register error:", err);
    return res.status(500).json({ error: "Server error" });
  }
}
