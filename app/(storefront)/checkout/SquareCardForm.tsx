"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

type SquareCustomer = {
  fullName: string;
  email: string;
  phone: string;
  addressLine1?: string;
  addressLine2?: string;
  city?: string;
  state?: string;
  postalCode?: string;
};

type SquareCardFormProps = {
  orderId: string;
  orderNumber: string;
  total: number;
  customer: SquareCustomer;
};

type SquareVerificationDetails = {
  amount: string;
  currencyCode: "USD";
  intent: "CHARGE";
  customerInitiated: boolean;
  sellerKeyedIn: boolean;
  billingContact: {
    givenName: string;
    familyName: string;
    email: string;
    phone: string;
    addressLines?: string[];
    city?: string;
    state?: string;
    postalCode?: string;
    countryCode: "US";
  };
};

type SquareCard = {
  attach: (selector: string) => Promise<void>;
  tokenize: (verificationDetails: SquareVerificationDetails) => Promise<{
    status: string;
    token?: string;
    errors?: Array<{ message?: string }>;
  }>;
  destroy: () => Promise<void>;
};

type SquarePayments = {
  card: () => Promise<SquareCard>;
};

type SquareWindow = Window & {
  Square?: {
    payments: (applicationId: string, locationId: string) => SquarePayments;
  };
};

export default function SquareCardForm({
  orderId,
  orderNumber,
  total,
  customer,
}: SquareCardFormProps) {
  const router = useRouter();
  const cardRef = useRef<SquareCard | null>(null);

  const [isReady, setIsReady] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let mounted = true;

    async function initializeSquare() {
      try {
        const applicationId = process.env.NEXT_PUBLIC_SQUARE_APPLICATION_ID;
        const locationId = process.env.NEXT_PUBLIC_SQUARE_LOCATION_ID;

        if (!applicationId || !locationId) {
          throw new Error("Square payment configuration is missing.");
        }

        const squareWindow = window as SquareWindow;
        const scriptUrl = "https://sandbox.web.squarecdn.com/v1/square.js";

        if (!squareWindow.Square) {
          let script = document.querySelector<HTMLScriptElement>(
            `script[src="${scriptUrl}"]`,
          );

          if (!script) {
            script = document.createElement("script");
            script.src = scriptUrl;
            script.async = true;
            document.body.appendChild(script);
          }

          await new Promise<void>((resolve, reject) => {
            if (squareWindow.Square) {
              resolve();
              return;
            }

            script!.addEventListener("load", () => resolve(), {
              once: true,
            });
            script!.addEventListener(
              "error",
              () => reject(new Error("Unable to load Square.")),
              { once: true },
            );
          });
        }

        if (!mounted || !squareWindow.Square) {
          throw new Error("Square could not be initialized.");
        }

        const payments = squareWindow.Square.payments(
          applicationId,
          locationId,
        );

        const card = await payments.card();
        await card.attach("#square-card-container");

        if (!mounted) {
          await card.destroy();
          return;
        }

        cardRef.current = card;
        setIsReady(true);
      } catch (initializationError) {
        console.error("Square initialization error:", initializationError);

        if (mounted) {
          setError(
            initializationError instanceof Error
              ? initializationError.message
              : "Unable to initialize card payment.",
          );
        }
      }
    }

    initializeSquare();

    return () => {
      mounted = false;

      if (cardRef.current) {
        void cardRef.current.destroy();
        cardRef.current = null;
      }
    };
  }, []);

  async function handlePayment() {
    if (!cardRef.current || isProcessing) return;

    setIsProcessing(true);
    setError("");

    try {
      const nameParts = customer.fullName.trim().split(/\s+/);
      const givenName = nameParts.shift() ?? "";
      const familyName = nameParts.join(" ") || givenName;

      const addressLines = [
        customer.addressLine1,
        customer.addressLine2,
      ].filter((line): line is string => Boolean(line?.trim()));

      const verificationDetails: SquareVerificationDetails = {
        amount: total.toFixed(2),
        currencyCode: "USD",
        intent: "CHARGE",
        customerInitiated: true,
        sellerKeyedIn: false,
        billingContact: {
          givenName,
          familyName,
          email: customer.email,
          phone: customer.phone,
          countryCode: "US",
          ...(addressLines.length > 0 ? { addressLines } : {}),
          ...(customer.city ? { city: customer.city } : {}),
          ...(customer.state ? { state: customer.state } : {}),
          ...(customer.postalCode ? { postalCode: customer.postalCode } : {}),
        },
      };

      const result = await cardRef.current.tokenize(verificationDetails);

      if (result.status !== "OK" || !result.token) {
        throw new Error(
          result.errors?.[0]?.message ||
            "Please check your card information and try again.",
        );
      }

      const response = await fetch("/api/square/pay", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          orderId,
          sourceId: result.token,
          idempotencyKey: crypto.randomUUID(),
        }),
      });

      const paymentResult = await response.json();

      if (!response.ok || !paymentResult.success) {
        throw new Error(
          paymentResult.error || "Payment could not be processed.",
        );
      }

      router.push(`/checkout/success?order_id=${encodeURIComponent(orderId)}`);
    } catch (paymentError) {
      console.error("Square payment error:", paymentError);

      setError(
        paymentError instanceof Error
          ? paymentError.message
          : "Something went wrong. Please try again.",
      );
    } finally {
      setIsProcessing(false);
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h3 className="text-lg font-semibold text-[#25313A]">Card payment</h3>
        <p className="mt-1 text-sm text-[#64717A]">
          Secure payment for order {orderNumber}.
        </p>
      </div>

      <div
        id="square-card-container"
        className="min-h-25 rounded-xl border border-[#E5E0D8] bg-white p-3"
      />

      {error && (
        <p
          role="alert"
          className="rounded-lg bg-red-50 p-3 text-sm text-red-700"
        >
          {error}
        </p>
      )}

      <button
        type="button"
        onClick={handlePayment}
        disabled={!isReady || isProcessing}
        className="w-full rounded-xl bg-[#095E8E] px-5 py-3 font-semibold text-white transition hover:bg-[#317DA2] disabled:cursor-not-allowed disabled:opacity-50"
      >
        {isProcessing
          ? "Processing payment..."
          : isReady
            ? `Pay ${new Intl.NumberFormat("en-US", {
                style: "currency",
                currency: "USD",
              }).format(total)}`
            : "Loading secure card form..."}
      </button>

      <p className="text-center text-xs text-[#64717A]">
        Your card information is securely processed by Square.
      </p>
    </div>
  );
}
