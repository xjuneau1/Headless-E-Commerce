import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/app/lib/prisma";
import jwt from "jsonwebtoken";
import { cookies } from "next/headers";
import { createStorefrontToken } from "@/app/lib/storefront";

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null);
    if (!body) {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    let { email, password, first_name, last_name } = body as {
      email?: string;
      password?: string;
      first_name?: string;
      last_name?: string;
    };

    email = (email ?? "").trim().toLowerCase();
    first_name = (first_name ?? "").trim();
    last_name = (last_name ?? "").trim();

    if (!email || !password || !first_name || !last_name) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 }
      );
    }

    const existingUser = await prisma.user.findUnique({ where: { email } });
    if (existingUser) {
      return NextResponse.json({ error: "Account already exists" }, { status: 409 });
    }

    // 1) Create BigCommerce customer
    const bcRes = await fetch(
      `${process.env.BIGCOMMERCE_API_BASE_URL}/v3/customers`,
      {
        method: "POST",
        headers: {
          "X-Auth-Token": process.env.BIGCOMMERCE_ACCESS_TOKEN!,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify([{ email, first_name, last_name }]),
      }
    );

    const bcText = await bcRes.text();
    let bcJson: any = null;
    try {
      bcJson = bcText ? JSON.parse(bcText) : null;
    } catch {
      bcJson = null;
    }

    if (!bcRes.ok || !bcJson?.data?.[0]?.id) {
      console.error("BC CREATE CUSTOMER ERROR:", {
        status: bcRes.status,
        body: bcJson ?? bcText,
      });
      return NextResponse.json(
        { error: "Failed to create BigCommerce customer" },
        { status: 500 }
      );
    }

    const bcCustomerId: number = bcJson.data[0].id;

    // 2) Create local user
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

    // 3) Generate JWT (include claims your /api/auth/me expects)
    const token = jwt.sign(
      {
        userId: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        bcCustomerId,
      },
      process.env.JWT_SECRET!,
      { expiresIn: "7d" }
    );

    // 4) Set cookies
    const cookieStore = cookies();

    (await cookieStore).set("auth_token", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });

    try {
      const storefrontToken = await createStorefrontToken(bcCustomerId);
      (await cookieStore).set("storefront_token", storefrontToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 24, // 24h
      });
    } catch (e) {
      // Don’t fail registration if storefront token fails; you can mint later.
      console.error("Storefront token creation failed during register:", e);
    }

    return NextResponse.json({
      success: true,
      user: {
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        bcCustomerId,
      },
    });
  } catch (err) {
    console.error("Registration error:", err);
    return NextResponse.json(
      { error: "Server error during registration" },
      { status: 500 }
    );
  }
}
