type TurnstileVerificationResult = {
  success: boolean;
  "error-codes"?: string[];
};

function isLocalDevelopmentRequest(request: Request): boolean {
  if (process.env.NODE_ENV === "production") return false;

  const host = request.headers.get("host")?.toLowerCase() ?? "";
  return host.includes("localhost") || host.includes("127.0.0.1");
}

function getRequestIp(request: Request): string | null {
  const forwardedFor = request.headers.get("x-forwarded-for");
  if (forwardedFor) {
    const firstIp = forwardedFor.split(",")[0]?.trim();
    if (firstIp) return firstIp;
  }

  const realIp = request.headers.get("x-real-ip");
  if (realIp) return realIp.trim();

  const cfIp = request.headers.get("cf-connecting-ip");
  if (cfIp) return cfIp.trim();

  return null;
}

export async function verifyTurnstileToken(request: Request, token: string | null | undefined) {
  if (isLocalDevelopmentRequest(request)) {
    return { ok: true, reason: "local-dev-bypass" as const };
  }

  const secret = process.env.TURNSTILE_SECRET_KEY;

  if (!secret) {
    return { ok: true, reason: "not-configured" as const };
  }

  if (!token) {
    return { ok: false, reason: "missing-token" as const };
  }

  try {
    const body = new URLSearchParams({
      secret,
      response: token,
    });

    const ip = getRequestIp(request);
    if (ip) {
      body.set("remoteip", ip);
    }

    const response = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body,
      cache: "no-store",
    });

    if (!response.ok) {
      return { ok: false, reason: "verification-failed" as const };
    }

    const result = (await response.json().catch(() => null)) as TurnstileVerificationResult | null;
    if (!result?.success) {
      return {
        ok: false,
        reason: "verification-failed" as const,
        errors: result?.["error-codes"] ?? [],
      };
    }

    return { ok: true, reason: "verified" as const };
  } catch {
    return { ok: false, reason: "verification-error" as const };
  }
}
