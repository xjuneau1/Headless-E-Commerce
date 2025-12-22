// app/api/auth/callback.ts
import type { NextApiRequest, NextApiResponse } from "next";
import jwt from "jsonwebtoken";
import cookie from "cookie";

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const { jwt: token } = req.query;

  if (!token || typeof token !== "string") {
    return res.status(400).send("Missing token");
  }

  try {
    // Verify JWT using your BC store public key
    const bcPublicKey = process.env.BC_STORE_JWT_PUBLIC_KEY!;
    const payload = jwt.verify(token, bcPublicKey) as any;

    // payload contains customer info
    const customer = {
      id: payload.sub,
      email: payload.email,
      firstName: payload.first_name,
      lastName: payload.last_name,
    };

    // Set secure cookie for your app
    res.setHeader("Set-Cookie", cookie.serialize("user", JSON.stringify(customer), {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 7, // 7 days
    }));

    // Redirect to app homepage
    res.redirect("/");
  } catch (err) {
    console.error("JWT verification error:", err);
    return res.status(401).send("Invalid token");
  }
}
