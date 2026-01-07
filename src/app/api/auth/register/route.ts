import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/app/lib/prisma";
import jwt from "jsonwebtoken";
import { cookies } from "next/headers";

export async function POST(req: Request) {
  try {
    const { email, password, first_name, last_name } = await req.json();

    if (!email || !password || !first_name || !last_name) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    const existingUser = await prisma.user.findUnique({ where: { email } });
    if (existingUser) return NextResponse.json({ error: "Account already exists" }, { status: 409 });

    const bcRes = await fetch(`${process.env.BIGCOMMERCE_API_BASE_URL}/v3/customers`, {
      method: "POST",
      headers: {
        "X-Auth-Token": process.env.BIGCOMMERCE_ACCESS_TOKEN!,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify([{ email, first_name, last_name }]),
    });

    const bcJson = await bcRes.json();
    if (!bcRes.ok || !Array.isArray(bcJson.data)) {
      console.error("BC error:", bcJson);
      return NextResponse.json({ error: "Failed to create BigCommerce customer" }, { status: 500 });
    }

    const bcCustomerId = bcJson.data[0].id;
    const passwordHash = await bcrypt.hash(password, 12);

    const user = await prisma.user.create({
      data: {
        email,
        password: passwordHash,
        firstName: first_name,
        lastName: last_name,
        bcCustomerId,
      },
    });

    // Generate JWT
    const token = jwt.sign({ userId: user.id, bcCustomerId }, process.env.JWT_SECRET!, { expiresIn: "7d" });

    // Set cookie
    const cookieStore = await cookies();
    cookieStore.set({
      name: "auth_token",
      value: token,
      httpOnly: true,
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });

    return NextResponse.json({ success: true, user: { email: user.email, firstName: user.firstName, lastName: user.lastName } });
  } catch (err) {
    console.error("Registration error:", err);
    return NextResponse.json({ error: "Server error during registration" }, { status: 500 });
  }
}
