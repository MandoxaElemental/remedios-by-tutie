import { NextResponse } from "next/server";
import type Stripe from "stripe";

import { stripe } from "@/lib/stripe";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  sendOrderReceipt,
  type ReceiptOrder,
} from "@/lib/emails/send-order-receipt";

export async function POST(request: Request) {
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

  if (!webhookSecret) {
    console.error("Missing STRIPE_WEBHOOK_SECRET.");
    return NextResponse.json(
      { error: "Webhook configuration is missing." },
      { status: 500 },
    );
  }

  const signature = request.headers.get("stripe-signature");

  if (!signature) {
    return NextResponse.json(
      { error: "Missing Stripe signature." },
      { status: 400 },
    );
  }

  let event: Stripe.Event;

  try {
    const body = await request.text();

    event = stripe.webhooks.constructEvent(body, signature, webhookSecret);
  } catch (error) {
    console.error("Stripe webhook signature verification failed:", error);

    return NextResponse.json(
      { error: "Invalid webhook signature." },
      { status: 400 },
    );
  }

  // We currently handle completed Checkout Sessions.
  if (event.type !== "checkout.session.completed") {
    return NextResponse.json({ received: true });
  }

  const session = event.data.object as Stripe.Checkout.Session;

  // Never send a paid receipt for an unpaid Checkout Session.
  if (session.payment_status !== "paid") {
    return NextResponse.json({
      received: true,
      message: "Payment is not yet confirmed.",
    });
  }

  const orderId = session.metadata?.orderId;
  const orderNumber = session.metadata?.orderNumber;

  if (!orderId || !orderNumber) {
    console.error("Checkout Session is missing order metadata:", session.id);

    return NextResponse.json(
      { error: "Missing order metadata." },
      { status: 400 },
    );
  }

  const supabase = createAdminClient();

  try {
    // Retrieve the exact order associated with this Stripe session.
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
      .eq("id", orderId)
      .eq("order_number", orderNumber)
      .eq("payment_reference", session.id)
      .maybeSingle();

    if (orderError) {
      throw orderError;
    }

    if (!orderData) {
      console.error("No matching order found for Stripe session:", session.id);

      return NextResponse.json(
        { error: "Matching order not found." },
        { status: 404 },
      );
    }

    // Update payment status without changing the bakery's order-processing status.
    const { error: paymentError } = await supabase
      .from("orders")
      .update({ payment_status: "paid" })
      .eq("id", orderId)
      .eq("payment_reference", session.id);

    if (paymentError) {
      throw paymentError;
    }

    // Atomically claim the receipt so concurrent webhook retries cannot
    // send multiple emails for the same order.
    const { data: claimedOrder, error: claimError } = await supabase
      .from("orders")
      .update({ receipt_email_status: "sending" })
      .eq("id", orderId)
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
        .eq("id", orderId);

      if (sentError) {
        throw sentError;
      }

      console.log(`Receipt email sent for order ${orderNumber}.`);

      return NextResponse.json({
        received: true,
        receiptEmail: "sent",
      });
    } catch (emailError) {
      console.error(
        `Receipt email failed for order ${orderNumber}:`,
        emailError,
      );

      await supabase
        .from("orders")
        .update({ receipt_email_status: "failed" })
        .eq("id", orderId)
        .eq("receipt_email_status", "sending");

      // Return an error so Stripe can retry the webhook.
      return NextResponse.json(
        { error: "Receipt email failed." },
        { status: 500 },
      );
    }
  } catch (error) {
    console.error("Stripe webhook processing error:", error);

    return NextResponse.json(
      { error: "Webhook processing failed." },
      { status: 500 },
    );
  }
}
