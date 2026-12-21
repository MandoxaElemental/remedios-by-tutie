import { NextResponse } from "next/server";
import { stripe } from "@/lib/stripe";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type Stripe from "stripe";

type CheckoutItemInput = {
  itemId: string;
  quantity: number;
  selectedOptions?: {
    optionGroupId: string;
    optionId: string;
  }[];
  specialInstructions?: string;
};

type CheckoutBody = {
  dropId: string;
  customer: {
    fullName: string;
    email: string;
    phone: string;
  };
  fulfillmentType: "pickup" | "delivery";
  pickup?: {
    date: string;
    time: string;
  };
  delivery?: {
    addressLine1: string;
    addressLine2?: string;
    city: string;
    state: string;
    postalCode: string;
    instructions?: string;
  };
  customerNotes?: string;
  items: CheckoutItemInput[];
};

type DatabaseOption = {
  id: string;
  name: string;
  price_adjustment: number;
  is_active: boolean;
};

type DatabaseOptionGroup = {
  id: string;
  name: string;
  selection_type: "single" | "multiple";
  is_required: boolean;
  min_selections: number;
  max_selections: number | null;
  item_options: DatabaseOption[];
};

type DatabaseItem = {
  id: string;
  name: string;
  description: string | null;
  base_price: number;
  tax_rate: number;
  is_active: boolean;
  allow_special_instructions: boolean;
  special_instructions_max_length: number;
  option_groups: DatabaseOptionGroup[];
};

type DatabaseDropItem = {
  id: string;
  item_id: string;
  price_override: number | null;
  quantity_limit: number | null;
  is_available: boolean;
  items: DatabaseItem | null;
};

function jsonError(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

function roundMoney(value: number) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function isValidEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function isValidTime(value: string) {
  return /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(value);
}

function normalizeTime(value: string) {
  return value.slice(0, 5);
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as CheckoutBody;

    // Basic request validation.
    if (
      !body ||
      typeof body.dropId !== "string" ||
      !body.customer ||
      !Array.isArray(body.items) ||
      body.items.length === 0
    ) {
      return jsonError("Invalid checkout information.");
    }

    const fullName = body.customer.fullName?.trim();
    const email = body.customer.email?.trim().toLowerCase();
    const phone = body.customer.phone?.trim();

    if (!fullName || fullName.length > 150) {
      return jsonError("Please enter a valid full name.");
    }

    if (!email || !isValidEmail(email) || email.length > 254) {
      return jsonError("Please enter a valid email address.");
    }

    if (!phone || phone.length > 40) {
      return jsonError("Please enter a valid phone number.");
    }

    if (!["pickup", "delivery"].includes(body.fulfillmentType)) {
      return jsonError("Please select a valid fulfillment method.");
    }

    if (body.items.length > 50) {
      return jsonError("Too many items in this order.");
    }

    // Verify the signed-in user using their server-side session.
    // Never accept an auth user ID supplied by the browser.
    const sessionClient = await createClient();
    const {
      data: { user },
      error: authError,
    } = await sessionClient.auth.getUser();

    if (authError) {
      console.error("Checkout authentication error:", authError);
    }

    const authUserId = user?.id ?? null;

    // The admin client is used only on the server.
    // Its service-role key must never be exposed to the browser.
    const supabase = createAdminClient();

    // Load the drop.
    const { data: drop, error: dropError } = await supabase
      .from("drops")
      .select(
        `
        id,
        name,
        status,
        visibility,
        order_opens_at,
        order_closes_at,
        allows_pickup,
        allows_delivery,
        delivery_fee,
        pickup_date,
        pickup_start_time,
        pickup_end_time,
        pickup_location,
        pickup_location_id
      `,
      )
      .eq("id", body.dropId)
      .maybeSingle();

    if (dropError) {
      console.error("Checkout drop lookup error:", dropError);
      return jsonError("Unable to verify this collection.", 500);
    }

    if (!drop || drop.status !== "published" || drop.visibility !== "public") {
      return jsonError("This collection is not currently available.");
    }

    const now = Date.now();

    if (drop.order_opens_at && now < new Date(drop.order_opens_at).getTime()) {
      return jsonError("Ordering for this collection has not opened yet.");
    }

    if (
      drop.order_closes_at &&
      now > new Date(drop.order_closes_at).getTime()
    ) {
      return jsonError("The ordering period for this collection has closed.");
    }

    // Verify fulfillment availability.
    if (body.fulfillmentType === "pickup" && !drop.allows_pickup) {
      return jsonError("Pickup is not available for this collection.");
    }

    if (body.fulfillmentType === "delivery" && !drop.allows_delivery) {
      return jsonError("Delivery is not available for this collection.");
    }

    // Load all available items and their option groups from the database.
    const { data: dropItems, error: itemsError } = await supabase
      .from("drop_items")
      .select(
        `
        id,
        item_id,
        price_override,
        quantity_limit,
        is_available,
        items (
          id,
          name,
          description,
          base_price,
          tax_rate,
          is_active,
          allow_special_instructions,
          special_instructions_max_length,
          option_groups (
            id,
            name,
            selection_type,
            is_required,
            min_selections,
            max_selections,
            item_options (
              id,
              name,
              price_adjustment,
              is_active
            )
          )
        )
      `,
      )
      .eq("drop_id", body.dropId);

    if (itemsError) {
      console.error("Checkout item lookup error:", itemsError);
      return jsonError("Unable to verify the items in this collection.", 500);
    }

    const availableItems = (dropItems ?? []) as unknown as DatabaseDropItem[];

    const orderItems: {
      item_id: string;
      drop_item_id: string;
      item_name: string;
      item_description: string | null;
      quantity: number;
      unit_price: number;
      tax_rate: number;
      line_subtotal: number;
      line_tax: number;
      special_instructions: string | null;
      options: {
        option_group_id: string;
        item_option_id: string;
        group_name: string;
        option_name: string;
        price_adjustment: number;
      }[];
    }[] = [];

    let subtotal = 0;
    let taxTotal = 0;

    // Validate and calculate every item using database values.
    for (const requestedItem of body.items) {
      if (
        !requestedItem ||
        typeof requestedItem.itemId !== "string" ||
        !Number.isInteger(requestedItem.quantity) ||
        requestedItem.quantity < 1 ||
        requestedItem.quantity > 100
      ) {
        return jsonError("One or more items have invalid quantities.");
      }

      const dropItem = availableItems.find(
        (entry) =>
          entry.item_id === requestedItem.itemId &&
          entry.is_available &&
          entry.items?.is_active,
      );

      if (!dropItem || !dropItem.items) {
        return jsonError("One or more selected items are no longer available.");
      }

      if (
        dropItem.quantity_limit !== null &&
        requestedItem.quantity > dropItem.quantity_limit
      ) {
        return jsonError(
          `${dropItem.items.name} exceeds the available quantity limit.`,
        );
      }

      const item = dropItem.items;
      const selections = requestedItem.selectedOptions ?? [];

      if (!Array.isArray(selections)) {
        return jsonError("Invalid item options.");
      }

      // Reject duplicate option IDs and duplicate group/option pairs.
      const selectedOptionIds = selections.map(
        (selection) => selection.optionId,
      );

      if (
        new Set(selectedOptionIds).size !== selectedOptionIds.length ||
        selections.some(
          (selection) =>
            !selection ||
            typeof selection.optionGroupId !== "string" ||
            typeof selection.optionId !== "string",
        )
      ) {
        return jsonError("Invalid or duplicate item options.");
      }

      const selectedSnapshots: {
        option_group_id: string;
        item_option_id: string;
        group_name: string;
        option_name: string;
        price_adjustment: number;
      }[] = [];

      let optionsTotal = 0;

      // Validate each option group and its selection rules.
      for (const group of item.option_groups ?? []) {
        const groupSelections = selections.filter(
          (selection) => selection.optionGroupId === group.id,
        );

        const minimum = group.is_required
          ? Math.max(1, group.min_selections)
          : group.min_selections;

        if (groupSelections.length < minimum) {
          return jsonError(
            `Please complete the "${group.name}" selection for ${item.name}.`,
          );
        }

        if (
          group.max_selections !== null &&
          groupSelections.length > group.max_selections
        ) {
          return jsonError(
            `Too many selections for "${group.name}" on ${item.name}.`,
          );
        }

        if (group.selection_type === "single" && groupSelections.length > 1) {
          return jsonError(
            `Only one selection is allowed for "${group.name}".`,
          );
        }

        for (const selection of groupSelections) {
          const option = group.item_options?.find(
            (entry) => entry.id === selection.optionId && entry.is_active,
          );

          if (!option) {
            return jsonError(
              `An option for ${item.name} is no longer available.`,
            );
          }

          const adjustment = Number(option.price_adjustment);

          if (!Number.isFinite(adjustment)) {
            return jsonError("Invalid option pricing.");
          }

          optionsTotal += adjustment;

          selectedSnapshots.push({
            option_group_id: group.id,
            item_option_id: option.id,
            group_name: group.name,
            option_name: option.name,
            price_adjustment: adjustment,
          });
        }
      }

      // Ensure the browser did not submit options from another item/group.
      const validGroupIds = new Set(
        (item.option_groups ?? []).map((group) => group.id),
      );

      if (
        selections.some(
          (selection) => !validGroupIds.has(selection.optionGroupId),
        )
      ) {
        return jsonError("An option does not belong to the selected item.");
      }

      const specialInstructions =
        requestedItem.specialInstructions?.trim() ?? "";

      if (
        specialInstructions &&
        (!item.allow_special_instructions ||
          specialInstructions.length > item.special_instructions_max_length)
      ) {
        return jsonError(
          `Special instructions are not available or are too long for ${item.name}.`,
        );
      }

      const unitPrice = Number(dropItem.price_override ?? item.base_price);

      const taxRate = Number(item.tax_rate);

      if (
        !Number.isFinite(unitPrice) ||
        unitPrice < 0 ||
        !Number.isFinite(taxRate) ||
        taxRate < 0 ||
        taxRate > 100
      ) {
        return jsonError("Invalid item pricing.");
      }

      const lineSubtotal = roundMoney(
        (unitPrice + optionsTotal) * requestedItem.quantity,
      );

      const lineTax = roundMoney(lineSubtotal * (taxRate / 100));

      subtotal += lineSubtotal;
      taxTotal += lineTax;

      orderItems.push({
        item_id: item.id,
        drop_item_id: dropItem.id,
        item_name: item.name,
        item_description: item.description,
        quantity: requestedItem.quantity,
        unit_price: unitPrice,
        tax_rate: taxRate,
        line_subtotal: lineSubtotal,
        line_tax: lineTax,
        special_instructions: specialInstructions || null,
        options: selectedSnapshots,
      });
    }

    subtotal = roundMoney(subtotal);
    taxTotal = roundMoney(taxTotal);

    // Validate pickup schedule.
    let pickupDate: string | null = null;
    let pickupStartTime: string | null = null;
    let pickupEndTime: string | null = null;
    let pickupTime: string | null = null;
    let pickupLocation: string | null = null;

    if (body.fulfillmentType === "pickup") {
      if (
        !body.pickup?.date ||
        !body.pickup?.time ||
        !isValidTime(body.pickup.time)
      ) {
        return jsonError("Please select a valid pickup date and time.");
      }

      const { data: schedules, error: scheduleError } = await supabase
        .from("drop_pickup_dates")
        .select("pickup_date, pickup_start_time, pickup_end_time")
        .eq("drop_id", body.dropId);

      if (scheduleError) {
        console.error("Checkout pickup schedule error:", scheduleError);
        return jsonError("Unable to verify the pickup schedule.", 500);
      }

      const schedule =
        (schedules ?? []).find(
          (entry) => entry.pickup_date === body.pickup!.date,
        ) ??
        ((!schedules || schedules.length === 0) &&
        drop.pickup_date === body.pickup.date
          ? {
              pickup_date: drop.pickup_date,
              pickup_start_time: drop.pickup_start_time,
              pickup_end_time: drop.pickup_end_time,
            }
          : null);

      if (
        !schedule ||
        !schedule.pickup_start_time ||
        !schedule.pickup_end_time
      ) {
        return jsonError("That pickup date is no longer available.");
      }

      const selectedTime = normalizeTime(body.pickup.time);
      const startTime = normalizeTime(schedule.pickup_start_time);
      const endTime = normalizeTime(schedule.pickup_end_time);

      const toMinutes = (time: string) => {
        const [hours, minutes] = time.split(":").map(Number);
        return hours * 60 + minutes;
      };

      const selectedMinutes = toMinutes(selectedTime);
      const startMinutes = toMinutes(startTime);
      const endMinutes = toMinutes(endTime);

      if (
        selectedMinutes < startMinutes ||
        selectedMinutes >= endMinutes ||
        (selectedMinutes - startMinutes) % 10 !== 0
      ) {
        return jsonError("That pickup time is no longer available.");
      }

      pickupDate = schedule.pickup_date;
      pickupStartTime = startTime;
      pickupEndTime = endTime;
      pickupTime = selectedTime;

      if (drop.pickup_location_id) {
        const { data: location, error: locationError } = await supabase
          .from("pickup_locations")
          .select("name, address")
          .eq("id", drop.pickup_location_id)
          .maybeSingle();

        if (locationError) {
          console.error("Pickup location lookup error:", locationError);
          return jsonError("Unable to verify the pickup location.", 500);
        }

        if (location) {
          pickupLocation = `${location.name} — ${location.address}`;
        }
      }

      pickupLocation ??= drop.pickup_location;

      if (!pickupLocation) {
        return jsonError("A pickup location has not been configured.");
      }
    }

    // Validate delivery address.
    let deliveryFee = 0;

    let deliveryAddressLine1: string | null = null;
    let deliveryAddressLine2: string | null = null;
    let deliveryCity: string | null = null;
    let deliveryState: string | null = null;
    let deliveryPostalCode: string | null = null;
    let deliveryInstructions: string | null = null;

    if (body.fulfillmentType === "delivery") {
      const delivery = body.delivery;

      if (
        !delivery ||
        !delivery.addressLine1?.trim() ||
        !delivery.city?.trim() ||
        !delivery.state?.trim() ||
        !delivery.postalCode?.trim()
      ) {
        return jsonError("Please complete your delivery address.");
      }

      if (
        delivery.addressLine1.length > 200 ||
        (delivery.addressLine2?.length ?? 0) > 200 ||
        delivery.city.length > 100 ||
        delivery.state.length > 100 ||
        delivery.postalCode.length > 20 ||
        (delivery.instructions?.length ?? 0) > 1000
      ) {
        return jsonError("One or more delivery fields are too long.");
      }

      deliveryAddressLine1 = delivery.addressLine1.trim();
      deliveryAddressLine2 = delivery.addressLine2?.trim() || null;
      deliveryCity = delivery.city.trim();
      deliveryState = delivery.state.trim();
      deliveryPostalCode = delivery.postalCode.trim();
      deliveryInstructions = delivery.instructions?.trim() || null;

      deliveryFee = Number(drop.delivery_fee);

      if (!Number.isFinite(deliveryFee) || deliveryFee < 0) {
        return jsonError("Invalid delivery fee.");
      }
    }

    const total = roundMoney(subtotal + taxTotal + deliveryFee);

    // Create the order and all its line items atomically.
    const { data: createdOrder, error: orderError } = await supabase.rpc(
      "create_checkout_order",
      {
        p_customer: {
          full_name: fullName,
          email,
          phone,
        },
        p_order: {
          drop_id: drop.id,
          fulfillment_type: body.fulfillmentType,
          pickup_date: pickupDate,
          pickup_start_time: pickupStartTime,
          pickup_end_time: pickupEndTime,
          pickup_time: pickupTime,
          pickup_location: pickupLocation,
          delivery_address_line1: deliveryAddressLine1,
          delivery_address_line2: deliveryAddressLine2,
          delivery_city: deliveryCity,
          delivery_state: deliveryState,
          delivery_postal_code: deliveryPostalCode,
          delivery_country: "US",
          delivery_instructions: deliveryInstructions,
          subtotal,
          tax_total: taxTotal,
          delivery_fee: deliveryFee,
          total,
          customer_notes: body.customerNotes?.trim() || null,
        },
        p_items: orderItems,
        p_auth_user_id: authUserId,
      },
    );

    if (orderError) {
      console.error("Checkout order creation error:", orderError);
      return jsonError("We couldn't create your order. Please try again.", 500);
    }

    if (!createdOrder?.success || !createdOrder?.order_id) {
      console.error("Unexpected checkout RPC response:", createdOrder);
      return jsonError(
        "We couldn't confirm your order. Please try again.",
        500,
      );
    }

    // Create a Square-hosted checkout link.
    const squareToken = process.env.SQUARE_ACCESS_TOKEN;
    const squareLocationId = process.env.SQUARE_LOCATION_ID;
    const squareEnvironment = process.env.SQUARE_ENVIRONMENT;

    const appUrl = process.env.APP_URL?.replace(/\/$/, "");

    if (
      !squareToken ||
      !squareLocationId ||
      !["sandbox", "production"].includes(squareEnvironment ?? "") ||
      !appUrl
    ) {
      console.error("Missing or invalid Square environment variables.");
      return jsonError("Checkout is temporarily unavailable.", 500);
    }

    const squareBaseUrl =
      squareEnvironment === "sandbox"
        ? "https://connect.squareupsandbox.com"
        : "https://connect.squareup.com";

    // Square expects payment amounts in cents.
    const amountInCents = Math.round(total * 100);

    if (!Number.isSafeInteger(amountInCents) || amountInCents <= 0) {
      return jsonError("Invalid payment amount.", 400);
    }

    const squareResponse = await fetch(
      `${squareBaseUrl}/v2/online-checkout/payment-links`,
      {
        method: "POST",
        headers: {
          "Square-Version": "2026-12-16",
          Authorization: `Bearer ${squareToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          idempotency_key: crypto.randomUUID(),

          description: `Remedios by Tutie order ${createdOrder.order_number}`,

          // Square receives one payment line.
          // Full itemization remains in our Supabase order.
          order: {
            location_id: squareLocationId,
            reference_id: createdOrder.order_id,
            line_items: [
              {
                name: `Remedios by Tutie order ${createdOrder.order_number}`,
                quantity: "1",
                base_price_money: {
                  amount: amountInCents,
                  currency: "USD",
                },
              },
            ],
          },

          pre_populated_data: {
            buyer_email: email,
            buyer_phone_number: phone,
          },

          checkout_options: {
            redirect_url: `${appUrl}/checkout/success?order_id=${createdOrder.order_id}`,
            ask_for_shipping_address: false,
            merchant_support_email: "orders@remediosbytutie.com",
          },

          payment_note: `Website order ${createdOrder.order_number}`,
        }),
      },
    );

    const squareResult = await squareResponse.json();

    if (!squareResponse.ok) {
      console.error("Square checkout creation error:", squareResult);

      return jsonError(
        "We couldn't set up your payment. Please try again.",
        500,
      );
    }

    const paymentLink = squareResult.payment_link;

    if (!paymentLink?.url || !paymentLink?.order_id) {
      console.error("Invalid Square payment link response:", squareResult);

      return jsonError("We couldn't generate the payment page.", 500);
    }

    // Save the Square order ID for webhook payment matching.
    const { error: paymentUpdateError } = await supabase
      .from("orders")
      .update({
        payment_method: "square",
        payment_reference: paymentLink.order_id,
      })
      .eq("id", createdOrder.order_id);

    if (paymentUpdateError) {
      console.error(
        "Failed to save Square payment reference:",
        paymentUpdateError,
      );

      return jsonError(
        "We couldn't finish setting up your payment. Please contact us before trying again.",
        500,
      );
    }

    return NextResponse.json({
      success: true,
      orderId: createdOrder.order_id,
      orderNumber: createdOrder.order_number,
      total,
      paymentStatus: "pending",
      checkoutUrl: paymentLink.url,
    });
  } catch (error) {
    console.error("Checkout API error:", error);
    return jsonError("An unexpected checkout error occurred.", 500);
  }
}
