import { NextResponse } from "next/server";
import { Resend } from "resend";

export const runtime = "nodejs";

const resend = new Resend(
  process.env.RESEND_API_KEY || "re_S1WjpCvE_HCyoipqRYrvbcmrfXSR8bFP3"
);

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export async function POST(request: Request) {
  try {
    const body = await request.json();

    const name = String(body?.name ?? "").trim();
    const email = String(body?.email ?? "").trim();
    const company = String(body?.company ?? "").trim();
    const phone = String(body?.phone ?? "").trim();
    const quantity = String(body?.quantity ?? "1").trim();
    const message = String(body?.message ?? "").trim();
    const productName = String(body?.productName ?? "").trim();
    const productId = String(body?.productId ?? "").trim();
    const productPath = String(body?.productPath ?? "").trim();
    const price = String(body?.price ?? "Price unavailable").trim();
    const selectedOptions = String(body?.selectedOptions ?? "No options selected").trim();

    if (!name || !email || !message || !productName) {
      return NextResponse.json(
        { error: "Name, email, message, and product are required." },
        { status: 400 }
      );
    }

    const productUrl = productPath
      ? `https://www.atlanticcompressor.com/products${productPath}?id=${encodeURIComponent(productId)}`
      : "Not provided";

    const { error } = await resend.emails.send({
      from: "onboarding@resend.dev",
      to: "xanderjuneau@gmail.com",
      replyTo: email,
      subject: `Quote Request: ${productName}`,
      html: `
        <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #1f2937;">
          <h2 style="margin-bottom: 16px; color: #1E3A5F;">New Personalized Quote Request</h2>
          <p><strong>Product:</strong> ${escapeHtml(productName)}</p>
          <p><strong>Product ID:</strong> ${escapeHtml(productId || "N/A")}</p>
          <p><strong>Current Price:</strong> ${escapeHtml(price)}</p>
          <p><strong>Quantity:</strong> ${escapeHtml(quantity)}</p>
          <p><strong>Selected Options:</strong> ${escapeHtml(selectedOptions)}</p>
          <hr style="margin: 20px 0; border: 0; border-top: 1px solid #e5e7eb;" />
          <p><strong>Name:</strong> ${escapeHtml(name)}</p>
          <p><strong>Email:</strong> ${escapeHtml(email)}</p>
          <p><strong>Company:</strong> ${escapeHtml(company || "N/A")}</p>
          <p><strong>Phone:</strong> ${escapeHtml(phone || "N/A")}</p>
          <p><strong>Product URL:</strong> ${escapeHtml(productUrl)}</p>
          <p><strong>Message:</strong></p>
          <p style="white-space: pre-line;">${escapeHtml(message)}</p>
        </div>
      `,
    });

    if (error) {
      console.error("RESEND ERROR:", error);
      return NextResponse.json(
        { error: "Unable to send quote request right now." },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("QUOTE REQUEST ERROR:", error);
    return NextResponse.json(
      { error: "Unable to send quote request right now." },
      { status: 500 }
    );
  }
}
