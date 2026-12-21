import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

type SquarePaymentResponse = {
  payment?: {
    id: string;
    status: string;
    reference_id?: string;
    location_id?: string;
    amount_money?: {
      amount: number;
      currency: string;
    };
  };
  errors?: Array<{
    code?: string;
    detail?: string;
    category?: string;
  }>;
};

export async function POST(request: Request) {
  try {
    const accessToken = process.env.SQUARE_ACCESS_TOKEN;
    const locationId = process.env.SQUARE_LOCATION_ID;
    const environment = process.env.SQUARE_ENVIRONMENT;

    if (!accessToken || !locationId || !environment) {
      console.error("Missing Square payment environment variables.");

      return NextResponse.json(
        { error: "Payment processing is not configured." },
        { status: 500 },
      );
    }

    const baseUrl =
      environment === "production"
        ? "https://connect.squareup.com"
        : "https://connect.squareupsandbox.com";

    let body: {
      orderId?: string;
      sourceId?: string;
      idempotencyKey?: string;
    };

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid payment request." },
        { status: 400 },
      );
    }

    const { orderId, sourceId, idempotencyKey } = body;

    const uuidRegex =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

    if (
      !orderId ||
      !uuidRegex.test(orderId) ||
      !sourceId ||
      typeof sourceId !== "string" ||
      !idempotencyKey ||
      !uuidRegex.test(idempotencyKey)
    ) {
      return NextResponse.json(
        { error: "Missing or invalid payment information." },
        { status: 400 },
      );
    }

    const supabase = createAdminClient();

    // Retrieve the order and its server-calculated total.
    const { data: order, error: orderError } = await supabase
      .from("orders")
      .select("id, order_number, total, payment_method, payment_status")
      .eq("id", orderId)
      .eq("payment_method", "square")
      .maybeSingle();

    if (orderError) {
      throw orderError;
    }

    if (!order) {
      return NextResponse.json({ error: "Order not found." }, { status: 404 });
    }

    if (order.payment_status === "paid") {
      return NextResponse.json(
        { error: "This order has already been paid." },
        { status: 409 },
      );
    }

    if (!["pending", "unpaid"].includes(order.payment_status)) {
      return NextResponse.json(
        { error: "This order is not eligible for payment." },
        { status: 409 },
      );
    }

    const total = Number(order.total);

    if (!Number.isFinite(total) || total <= 0) {
      return NextResponse.json(
        { error: "Invalid order total." },
        { status: 400 },
      );
    }

    const amount = Math.round(total * 100);

    // Charge the token created by Square's Web Payments SDK.
    const squareResponse = await fetch(`${baseUrl}/v2/payments`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
        "Square-Version": "2026-12-16",
      },
      body: JSON.stringify({
        source_id: sourceId,
        idempotency_key: idempotencyKey,
        amount_money: {
          amount,
          currency: "USD",
        },
        location_id: locationId,
        autocomplete: true,
        reference_id: order.id,
        note: `Remedios by Tutie order ${order.order_number}`,
      }),
    });

    const squareResult = (await squareResponse.json()) as SquarePaymentResponse;

    if (!squareResponse.ok || !squareResult.payment) {
      console.error("Square payment request failed:", squareResult.errors);

      return NextResponse.json(
        {
          error:
            squareResult.errors?.[0]?.detail ||
            "Square could not process this payment.",
        },
        { status: 400 },
      );
    }

    const payment = squareResult.payment;

    // Confirm Square returned the payment for this exact order.
    if (payment.reference_id !== order.id) {
      console.error("Square payment reference mismatch:", payment);

      return NextResponse.json(
        { error: "We couldn't verify the payment. Please contact us." },
        { status: 500 },
      );
    }

    // Verify the actual charged amount.
    if (
      payment.amount_money?.amount !== amount ||
      payment.amount_money?.currency !== "USD"
    ) {
      console.error("Square payment amount mismatch:", payment);

      return NextResponse.json(
        { error: "The payment amount could not be verified." },
        { status: 500 },
      );
    }

    if (payment.status === "FAILED" || payment.status === "CANCELED") {
      return NextResponse.json(
        { error: "Square declined or cancelled the payment." },
        { status: 402 },
      );
    }

    if (payment.status !== "COMPLETED") {
      console.error("Unexpected Square payment status:", payment.status);

      return NextResponse.json(
        {
          error:
            "Your payment is still being processed. Please don't submit another payment.",
        },
        { status: 409 },
      );
    }

    // The webhook remains responsible for marking the order paid.
    return NextResponse.json({
      success: true,
      orderId: order.id,
      orderNumber: order.order_number,
      paymentId: payment.id,
      paymentStatus: payment.status,
    });
  } catch (error) {
    console.error("Square payment endpoint error:", error);

    return NextResponse.json(
      { error: "Unable to process payment. Please try again." },
      { status: 500 },
    );
  }
}
