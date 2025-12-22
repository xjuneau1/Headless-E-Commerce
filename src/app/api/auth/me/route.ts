// app/api/auth/me.ts
import type { NextApiRequest, NextApiResponse } from "next";
import jwt from "jsonwebtoken";

export default function handler(req: NextApiRequest, res: NextApiResponse) {
  const token = req.cookies.auth_token;

  if (!token) return res.status(200).json({ user: null });

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET!) as any;
    const { email, first_name, last_name } = decoded;
    res.status(200).json({ user: { email, first_name, last_name } });
  } catch (err) {
    res.status(200).json({ user: null });
  }
}
