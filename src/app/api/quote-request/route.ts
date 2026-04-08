import { NextResponse } from "next/server";
import { Resend } from "resend";
import {
  getOptionalSafeString,
  getPositiveInt,
  isValidEmail,
  parseJsonBody,
  rejectIfDisallowedOrigin,
} from "../../lib/apiSecurity";
import { enforceRateLimit } from "../../lib/rateLimit";
import { verifyTurnstileToken } from "../../lib/turnstile";
import { siteConfig } from "@/app/lib/siteConfig";

export const runtime = "nodejs";

const resendApiKey = process.env.RESEND_API_KEY;
const resend = resendApiKey ? new Resend(resendApiKey) : null;
const quoteRequestTo = process.env.QUOTE_REQUEST_TO_EMAIL ?? siteConfig.company.email;
const quoteRequestFrom = process.env.QUOTE_REQUEST_FROM_EMAIL ?? "onboarding@resend.dev";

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
    const originError = rejectIfDisallowedOrigin(request);
    if (originError) return originError;

    const rateLimitError = enforceRateLimit(request, {
      keyPrefix: "quote-request",
      limit: 5,
      windowMs: 10 * 60 * 1000,
    });
    if (rateLimitError) return rateLimitError;

    const body = await parseJsonBody<Record<string, unknown>>(request);
    if (!body) {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const name = getOptionalSafeString(body.name, 100);
    const email = getOptionalSafeString(body.email, 120);
    const company = getOptionalSafeString(body.company, 120);
    const phone = getOptionalSafeString(body.phone, 40);
    const quantityValue = body.quantity == null ? 1 : getPositiveInt(body.quantity, { min: 1, max: 1000 });
    const message = getOptionalSafeString(body.message, 4000);
    const productName = getOptionalSafeString(body.productName, 200);
    const productId = getOptionalSafeString(body.productId, 50);
    const productPath = getOptionalSafeString(body.productPath, 250);
    const price = getOptionalSafeString(body.price, 100) || "Price unavailable";
    const selectedOptions = getOptionalSafeString(body.selectedOptions, 500) || "No options selected";
    const turnstileToken = getOptionalSafeString(body.turnstileToken, 2048);

    if (!name || !email || !isValidEmail(email) || !message || !productName) {
      return NextResponse.json(
        { error: "A valid name, email, message, and product are required." },
        { status: 400 }
      );
    }

    if (quantityValue == null) {
      return NextResponse.json({ error: "Quantity must be between 1 and 1000." }, { status: 400 });
    }

    const turnstileResult = await verifyTurnstileToken(request, turnstileToken || null);
    if (!turnstileResult.ok) {
      return NextResponse.json(
        { error: "Please complete the security check and try again." },
        { status: 400 }
      );
    }

    if (!resend) {
      console.error("QUOTE REQUEST ERROR: Missing RESEND_API_KEY");
      return NextResponse.json(
        { error: "Quote requests are temporarily unavailable." },
        { status: 503 }
      );
    }

    const quantity = String(quantityValue);
    const productUrl = productPath
      ? `${siteConfig.company.siteUrl}/products${productPath}?id=${encodeURIComponent(productId)}`
      : siteConfig.company.siteUrl;

    const { error } = await resend.emails.send({
      from: quoteRequestFrom,
      to: quoteRequestTo,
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
