import { NextResponse } from "next/server";
import { createHmac, timingSafeEqual } from "node:crypto";

import { createAdminClient } from "@/lib/supabase/admin";
import {
  sendOrderReceipt,
  type ReceiptOrder,
} from "@/lib/emails/send-order-receipt";

const SQUARE_WEBHOOK_URL = "https://www.remediosbytutie.com/api/square/webhook";

type SquarePayment = {
  id: string;
  status: string;
  reference_id?: string;
  location_id?: string;
  amount_money?: {
    amount: number;
    currency: string;
  };
};
type SquareWebhookEvent = {
  type: string;
  event_id: string;
  data?: {
    type?: string;
    id?: string;
    object?: {
      payment?: SquarePayment;
    };
  };
};

function verifySquareSignature(
  body: string,
  signature: string,
  signatureKey: string,
) {
  const expectedSignature = createHmac("sha256", signatureKey)
    .update(SQUARE_WEBHOOK_URL + body)
    .digest();

  let receivedSignature: Buffer;

  try {
    receivedSignature = Buffer.from(signature, "base64");
  } catch {
    return false;
  }

  if (receivedSignature.length !== expectedSignature.length) {
    return false;
  }

  return timingSafeEqual(expectedSignature, receivedSignature);
}

export async function POST(request: Request) {
  const signatureKey = process.env.SQUARE_WEBHOOK_SIGNATURE_KEY;

  if (!signatureKey) {
    console.error("Missing SQUARE_WEBHOOK_SIGNATURE_KEY.");

    return NextResponse.json(
      { error: "Webhook configuration is missing." },
      { status: 500 },
    );
  }

  const signature = request.headers.get("x-square-hmacsha256-signature");

  if (!signature) {
    return NextResponse.json(
      { error: "Missing Square signature." },
      { status: 400 },
    );
  }

  const body = await request.text();

  if (!verifySquareSignature(body, signature, signatureKey)) {
    console.error("Square webhook signature verification failed.");

    return NextResponse.json(
      { error: "Invalid webhook signature." },
      { status: 403 },
    );
  }

  let event: SquareWebhookEvent;

  try {
    event = JSON.parse(body) as SquareWebhookEvent;
  } catch {
    return NextResponse.json(
      { error: "Invalid webhook payload." },
      { status: 400 },
    );
  }

  // We only process payment updates.
  if (event.type !== "payment.updated") {
    return NextResponse.json({ received: true });
  }

  const payment = event.data?.object?.payment;

  if (!payment?.id) {
    console.error("Square payment event is missing payment data.");

    return NextResponse.json(
      { error: "Missing payment data." },
      { status: 400 },
    );
  }

  // Never mark an order paid unless Square confirms completion.
  if (payment.status !== "COMPLETED") {
    return NextResponse.json({
      received: true,
      message: `Payment status is ${payment.status}.`,
    });
  }

  if (!payment.reference_id) {
    console.error("Completed Square payment has no reference ID:", payment.id);

    return NextResponse.json(
      { error: "Missing Supabase order reference." },
      { status: 400 },
    );
  }

  const expectedLocationId = process.env.SQUARE_LOCATION_ID;

  if (expectedLocationId && payment.location_id !== expectedLocationId) {
    console.error("Square payment location does not match:", payment.id);

    return NextResponse.json({
      received: true,
      message: "Payment belongs to a different location.",
    });
  }

  const supabase = createAdminClient();

  try {
    // Find the exact Supabase order using the Square order ID
    // saved in payment_reference during checkout creation.
    const { data: orderData, error: orderError } = await supabase
      .from("orders")
      .select(
        `
        id,
        order_number,
        customer_name,
        customer_email,
        fulfillment_type,
        pickup_date,
        pickup_time,
        pickup_location,
        delivery_address_line1,
        delivery_address_line2,
        delivery_city,
        delivery_state,
        delivery_postal_code,
        delivery_instructions,
        subtotal,
        tax_total,
        delivery_fee,
        total,
        receipt_email_status,
        order_items (
          id,
          item_name,
          quantity,
          line_subtotal,
          special_instructions,
          order_item_options (
            group_name,
            option_name,
            price_adjustment
          )
        )
      `,
      )
      .eq("id", payment.reference_id)
      .eq("payment_method", "square")
      .maybeSingle();

    if (orderError) {
      throw orderError;
    }

    if (!orderData) {
      console.error(
        "No matching Supabase order found for Square payment:",
        payment.id,
        payment.reference_id,
      );

      return NextResponse.json(
        { error: "Matching order not found." },
        { status: 404 },
      );
    }

    // Independently verify the amount and currency against our database.
    const expectedAmount = Math.round(Number(orderData.total) * 100);

    if (
      payment.amount_money?.currency !== "USD" ||
      payment.amount_money?.amount !== expectedAmount
    ) {
      console.error("Square payment amount mismatch:", {
        paymentId: payment.id,
        expectedAmount,
        receivedAmount: payment.amount_money?.amount,
        currency: payment.amount_money?.currency,
      });

      return NextResponse.json(
        { error: "Payment amount does not match the order." },
        { status: 400 },
      );
    }

    // Update payment status without changing the bakery's order status.
    const { error: paymentError } = await supabase
      .from("orders")
      .update({
        payment_status: "paid",
        payment_reference: payment.id,
      })
      .eq("id", orderData.id)
      .eq("payment_method", "square");
    if (paymentError) {
      throw paymentError;
    }

    // Atomically claim the receipt so concurrent webhook retries
    // cannot send multiple emails for the same order.
    const { data: claimedOrder, error: claimError } = await supabase
      .from("orders")
      .update({ receipt_email_status: "sending" })
      .eq("id", orderData.id)
      .in("receipt_email_status", ["pending", "failed"])
      .select("id")
      .maybeSingle();

    if (claimError) {
      throw claimError;
    }

    // Already sent, or another webhook invocation is handling it.
    if (!claimedOrder) {
      return NextResponse.json({
        received: true,
        message: "Receipt already sent or currently being processed.",
      });
    }

    const order = orderData as unknown as ReceiptOrder;

    try {
      await sendOrderReceipt(order);

      const { error: sentError } = await supabase
        .from("orders")
        .update({
          receipt_email_status: "sent",
          receipt_email_sent_at: new Date().toISOString(),
        })
        .eq("id", orderData.id);

      if (sentError) {
        throw sentError;
      }

      console.log(
        `Square payment confirmed and receipt sent for order ${orderData.order_number}.`,
      );

      return NextResponse.json({
        received: true,
        payment: "paid",
        receiptEmail: "sent",
      });
    } catch (emailError) {
      console.error(
        `Receipt email failed for order ${orderData.order_number}:`,
        emailError,
      );

      await supabase
        .from("orders")
        .update({ receipt_email_status: "failed" })
        .eq("id", orderData.id)
        .eq("receipt_email_status", "sending");

      // Return an error so Square retries the webhook.
      return NextResponse.json(
        { error: "Receipt email failed." },
        { status: 500 },
      );
    }
  } catch (error) {
    console.error("Square webhook processing error:", error);

    return NextResponse.json(
      { error: "Webhook processing failed." },
      { status: 500 },
    );
  }
}
