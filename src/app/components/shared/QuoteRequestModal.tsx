"use client";

import { useEffect, useRef, useState } from "react";
import Script from "next/script";

type QuoteFormState = {
  name: string;
  email: string;
  company: string;
  phone: string;
  quantity: string;
  message: string;
};

type QuoteRequestModalProps = {
  isOpen: boolean;
  onClose: () => void;
  productName?: string | null;
  productId?: number | string | null;
  productPath?: string | null;
  price?: string;
  selectedOptions?: string;
  defaultQuantity?: number;
};

type TurnstileRenderOptions = {
  sitekey: string;
  callback?: (token: string) => void;
  "expired-callback"?: () => void;
  "error-callback"?: () => void;
  theme?: "light" | "dark" | "auto";
};

declare global {
  interface Window {
    turnstile?: {
      render: (container: HTMLElement, options: TurnstileRenderOptions) => string;
      reset: (widgetId?: string) => void;
    };
  }
}

export default function QuoteRequestModal({
  isOpen,
  onClose,
  productName,
  productId,
  productPath,
  price,
  selectedOptions,
  defaultQuantity = 1,
}: QuoteRequestModalProps) {
  const resolvedProductName = productName?.trim() || "General Quote Request";
  const hasProductContext = !!productName?.trim();
  const defaultMessage = hasProductContext
    ? `I'm interested in a personalized quote for ${resolvedProductName}.`
    : "I'm interested in a quote for equipment and services from Atlantic Compressor.";

  const [isVisible, setIsVisible] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [status, setStatus] = useState<{ type: "success" | "error"; message: string } | null>(null);
  const [form, setForm] = useState<QuoteFormState>({
    name: "",
    email: "",
    company: "",
    phone: "",
    quantity: String(Math.max(1, defaultQuantity)),
    message: defaultMessage,
  });

  const turnstileSiteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "";
  const isTurnstileEnabled = turnstileSiteKey.length > 0;
  const [isTurnstileReady, setIsTurnstileReady] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileError, setTurnstileError] = useState<string | null>(null);
  const turnstileWidgetIdRef = useRef<string | null>(null);
  const turnstileContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isOpen) {
      setIsVisible(false);
      setTurnstileToken("");
      setTurnstileError(null);
      turnstileWidgetIdRef.current = null;
      return;
    }

    setStatus(null);
    setForm((prev) => ({
      ...prev,
      quantity: String(Math.max(1, defaultQuantity)),
      message: defaultMessage,
    }));

    const frame = window.requestAnimationFrame(() => {
      setIsVisible(true);
    });

    return () => window.cancelAnimationFrame(frame);
  }, [defaultMessage, defaultQuantity, isOpen]);

  useEffect(() => {
    if (
      !isOpen ||
      !isTurnstileEnabled ||
      !isTurnstileReady ||
      !turnstileContainerRef.current ||
      typeof window === "undefined" ||
      !window.turnstile ||
      turnstileWidgetIdRef.current
    ) {
      return;
    }

    turnstileWidgetIdRef.current = window.turnstile.render(turnstileContainerRef.current, {
      sitekey: turnstileSiteKey,
      theme: "light",
      callback: (token: string) => {
        setTurnstileToken(token);
        setTurnstileError(null);
      },
      "expired-callback": () => {
        setTurnstileToken("");
        setTurnstileError("Verification expired. Please complete the security check again.");
      },
      "error-callback": () => {
        setTurnstileToken("");
        setTurnstileError("Security verification failed to load. Please refresh and try again.");
      },
    });
  }, [isOpen, isTurnstileEnabled, isTurnstileReady, turnstileSiteKey]);

  const updateField = (field: keyof QuoteFormState, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;

    if (isTurnstileEnabled && !turnstileToken) {
      setTurnstileError("Please complete the security check before sending your request.");
      return;
    }

    try {
      setIsSubmitting(true);
      setStatus(null);

      const response = await fetch("/api/quote-request", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          ...form,
          productId: productId ?? "",
          productName: resolvedProductName,
          productPath: productPath ?? "",
          price: price ?? "Quote based on requirements",
          selectedOptions: selectedOptions ?? "General inquiry",
          turnstileToken,
        }),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data?.error || "Unable to send quote request right now.");
      }

      setStatus({
        type: "success",
        message: "Your quote request has been sent. We’ll follow up shortly.",
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to send quote request right now.";
      setStatus({ type: "error", message });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <>
      {isTurnstileEnabled ? (
        <Script
          src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
          strategy="afterInteractive"
          onLoad={() => setIsTurnstileReady(true)}
        />
      ) : null}

      <div
        className={`fixed inset-0 z-[70] flex items-start justify-center overflow-y-auto bg-[#0E1F33]/60 px-4 pt-20 pb-6 transition-opacity duration-200 sm:px-6 sm:pt-24 ${isVisible ? "opacity-100" : "opacity-0"}`}
        onClick={(event) => {
          if (event.target === event.currentTarget) {
            onClose();
          }
        }}
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="quote-request-modal-title"
          className={`flex h-[calc(100dvh-5rem)] w-full flex-col overflow-hidden border border-black/5 bg-white shadow-2xl transition-all duration-200 sm:h-auto sm:max-h-[90vh] sm:max-w-xl ${isVisible ? "translate-y-0 scale-100" : "translate-y-3 scale-95"}`}
        >
          <div className="flex items-start justify-between gap-4 border-b border-black/5 bg-gradient-to-r from-[#F7FAFD] via-white to-[#EEF4FA] px-4 py-4 sm:px-6 sm:py-5">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#35597E]">
                Personalized Quote
              </p>
              <h2 id="quote-request-modal-title" className="mt-1 text-lg font-semibold text-[#1E3A5F] sm:text-xl">
                {hasProductContext ? `Request pricing for ${resolvedProductName}` : "Request a personalized quote"}
              </h2>
              <p className="mt-2 max-w-lg text-sm leading-6 text-gray-600">
                {hasProductContext
                  ? "Share your details and we’ll email you a tailored quote."
                  : "Tell us what you need and we’ll follow up with pricing and recommendations."}
              </p>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-2 px-4 text-2xl leading-none text-gray-400 transition hover:cursor-pointer hover:bg-white/80 hover:text-gray-700"
              aria-label="Close quote request form"
            >
              ×
            </button>
          </div>

          <form className="flex-1 space-y-4 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5" onSubmit={handleSubmit}>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="block text-sm text-gray-700">
                <span className="mb-1 block font-medium">Name</span>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(event) => updateField("name", event.target.value)}
                  className="w-full border border-black/10 px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20"
                />
              </label>

              <label className="block text-sm text-gray-700">
                <span className="mb-1 block font-medium">Email</span>
                <input
                  type="email"
                  required
                  value={form.email}
                  onChange={(event) => updateField("email", event.target.value)}
                  className="w-full border border-black/10 px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20"
                />
              </label>

              <label className="block text-sm text-gray-700">
                <span className="mb-1 block font-medium">Company</span>
                <input
                  type="text"
                  value={form.company}
                  onChange={(event) => updateField("company", event.target.value)}
                  className="w-full border border-black/10 px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20"
                />
              </label>

              <label className="block text-sm text-gray-700">
                <span className="mb-1 block font-medium">Phone</span>
                <input
                  type="tel"
                  value={form.phone}
                  onChange={(event) => updateField("phone", event.target.value)}
                  className="w-full border border-black/10 px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20"
                />
              </label>
            </div>

            <label className="block text-sm text-gray-700">
              <span className="mb-1 block font-medium">Quantity</span>
              <input
                type="number"
                min="1"
                required
                value={form.quantity}
                onChange={(event) => updateField("quantity", event.target.value)}
                className="w-full border border-black/10 px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20"
              />
            </label>

            <div className="border border-[#D9E3F0] bg-gradient-to-r from-[#F7FAFD] to-[#EEF4FA] p-4 text-sm text-gray-600">
              <div className="mb-3">
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#35597E]">
                  Quote Summary
                </p>
                <p className="mt-1 text-sm text-gray-500">
                  {hasProductContext
                    ? "We’ll use this information to prepare a more accurate quote for your setup."
                    : "Share a few details below and we’ll help match you with the right equipment or support."}
                </p>
              </div>

              {hasProductContext ? (
                <div className="space-y-2">
                  <div><span className="font-semibold text-[#1E3A5F]">Product:</span> {resolvedProductName}</div>
                  <div><span className="font-semibold text-[#1E3A5F]">Current price:</span> {price ?? "Price unavailable"}</div>
                  <div><span className="font-semibold text-[#1E3A5F]">Selected options:</span> {selectedOptions ?? "No options selected"}</div>
                </div>
              ) : (
                <div className="space-y-2">
                  <div><span className="font-semibold text-[#1E3A5F]">Request type:</span> General equipment quote</div>
                  <div>Tell us about the compressor, dryer, parts, or system support you need and our team will follow up.</div>
                </div>
              )}
            </div>

            <label className="block text-sm text-gray-700">
              <span className="mb-1 block font-medium">Message</span>
              <textarea
                required
                rows={5}
                value={form.message}
                onChange={(event) => updateField("message", event.target.value)}
                className="w-full border border-black/10 px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20"
              />
            </label>

            {isTurnstileEnabled ? (
              <div className="space-y-2 border border-[#D9E3F0] bg-[#FBFCFE] p-4">
                <span className="block text-sm font-medium text-gray-700">Security Check</span>
                <div
                  ref={turnstileContainerRef}
                  className="min-h-[72px] overflow-hidden border border-black/10 bg-white p-2"
                />
                <p className={`text-xs ${turnstileError ? "text-red-600" : "text-gray-500"}`}>
                  {turnstileError ?? "Please complete this verification to help prevent spam and abuse."}
                </p>
              </div>
            ) : null}

            {status ? (
              <p className={`text-sm ${status.type === "success" ? "text-emerald-700" : "text-red-600"}`}>
                {status.message}
              </p>
            ) : null}

            <div className="sticky bottom-0 -mx-4 mt-6 flex flex-col-reverse gap-2 border-t border-black/5 bg-white px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] sm:static sm:mx-0 sm:flex-row sm:justify-end sm:border-0 sm:bg-transparent sm:px-0 sm:pt-0 sm:pb-0">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-3 text-sm font-medium text-gray-600 transition hover:cursor-pointer hover:text-gray-900"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting || (isTurnstileEnabled && !turnstileToken)}
                className="bg-[#1E3A5F] px-4 py-3 text-sm font-semibold text-white transition hover:cursor-pointer hover:bg-[#162E4B] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSubmitting ? "Sending..." : "Send quote request"}
              </button>
            </div>
          </form>
        </div>
      </div>
    </>
  );
}
