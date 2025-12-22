// app/api/auth/register.ts
import type { NextApiRequest, NextApiResponse } from "next";
import jwt from "jsonwebtoken";
import cookie from "cookie";

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

  const { email, password, first_name, last_name } = req.body;

  if (!email || !password || !first_name || !last_name) {
    return res.status(400).json({ error: "All fields are required" });
  }

  try {
    // 1️⃣ Create the customer in BigCommerce
    const bcResponse = await fetch(
      `https://api.bigcommerce.com/stores/${process.env.BC_STORE_HASH}/v3/customers`,
      {
        method: "POST",
        headers: {
          "X-Auth-Token": process.env.BC_API_TOKEN!,
          "Content-Type": "application/json",
          "Accept": "application/json",
        },
        body: JSON.stringify({
          email,
          first_name,
          last_name,
          password, // BC allows setting password on creation
          // optional: customer_group_id, company, phone, etc.
        }),
      }
    );

    const bcData = await bcResponse.json();

    if (!bcResponse.ok) {
      console.error("BC Create Customer Error:", bcData);
      return res.status(400).json({ error: bcData?.errors || "Failed to create customer" });
    }

    // 2️⃣ Log in via BigCommerce login endpoint
    const loginUrl = `https://store-${process.env.BC_STORE_HASH}.mybigcommerce.com/login.php`;
    const loginResponse = await fetch(`${loginUrl}?action=check_login`, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({
        login_email: email,
        login_pass: password,
      }),
      redirect: "manual",
    });

    if (loginResponse.status !== 302) {
      return res.status(401).json({ error: "Failed to log in after registration" });
    }

    // 3️⃣ Create JWT for local app session
    const token = jwt.sign(
      { email, first_name, last_name, customer_id: bcData.data.id },
      process.env.JWT_SECRET!,
      { expiresIn: "7d" }
    );

    // 4️⃣ Set HTTP-only secure cookie
    res.setHeader(
      "Set-Cookie",
      cookie.serialize("auth_token", token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 24 * 7, // 7 days
      })
    );

    return res.status(200).json({ success: true, user: { email, first_name, last_name } });
  } catch (err) {
    console.error("Register API error:", err);
    return res.status(500).json({ error: "Server error" });
  }
}
