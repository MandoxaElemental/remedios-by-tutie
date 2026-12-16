import "server-only";

import { resend } from "@/lib/resend";

type ReceiptOption = {
  group_name: string;
  option_name: string;
  price_adjustment: number;
};

type ReceiptItem = {
  id: string;
  item_name: string;
  quantity: number;
  line_subtotal: number;
  special_instructions: string | null;
  order_item_options: ReceiptOption[];
};

export type ReceiptOrder = {
  id: string;
  order_number: string;
  customer_name: string;
  customer_email: string;
  fulfillment_type: "pickup" | "delivery";
  pickup_date: string | null;
  pickup_time: string | null;
  pickup_location: string | null;
  delivery_address_line1: string | null;
  delivery_address_line2: string | null;
  delivery_city: string | null;
  delivery_state: string | null;
  delivery_postal_code: string | null;
  delivery_instructions: string | null;
  subtotal: number;
  tax_total: number;
  delivery_fee: number;
  total: number;
  order_items: ReceiptItem[];
};

const money = (value: number) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(Number(value) || 0);

const escapeHtml = (value: unknown) =>
  String(value ?? "").replace(/[&<>"']/g, (char) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };

    return entities[char];
  });

function formatDate(value: string | null) {
  if (!value) return "";

  return new Date(`${value}T12:00:00`).toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "America/Los_Angeles",
  });
}

function formatTime(value: string | null) {
  if (!value) return "";

  const [hours, minutes] = value.split(":").map(Number);
  const date = new Date(2000, 0, 1, hours, minutes);

  return date.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
}

export async function sendOrderReceipt(order: ReceiptOrder) {
  if (!order.customer_email) {
    throw new Error("Order has no customer email address.");
  }

  const deliveryAddress = [
    order.delivery_address_line1,
    order.delivery_address_line2,
    [order.delivery_city, order.delivery_state, order.delivery_postal_code]
      .filter(Boolean)
      .join(", "),
  ]
    .filter(Boolean)
    .join(", ");

  const fulfillmentDetails =
    order.fulfillment_type === "pickup"
      ? `
        <p><strong>Pickup date:</strong> ${escapeHtml(formatDate(order.pickup_date))}</p>
        <p><strong>Pickup time:</strong> ${escapeHtml(formatTime(order.pickup_time))}</p>
        <p><strong>Pickup location:</strong> ${escapeHtml(order.pickup_location)}</p>
      `
      : `
        <p><strong>Delivery address:</strong> ${escapeHtml(deliveryAddress)}</p>
        ${
          order.delivery_instructions
            ? `<p><strong>Delivery instructions:</strong> ${escapeHtml(order.delivery_instructions)}</p>`
            : ""
        }
      `;

  const itemRows = order.order_items
    .map(
      (item) => `
        <tr>
          <td style="padding: 14px 0; border-bottom: 1px solid #E5E0D8;">
            <strong>${escapeHtml(item.item_name)}</strong>
            <div style="color: #6B7280; font-size: 13px; margin-top: 4px;">
              Quantity: ${item.quantity}
            </div>
            ${
              item.order_item_options?.length
                ? `<div style="color: #6B7280; font-size: 13px; margin-top: 6px;">
                    ${item.order_item_options
                      .map(
                        (option) =>
                          `${escapeHtml(option.group_name)}: ${escapeHtml(option.option_name)}${
                            Number(option.price_adjustment) > 0
                              ? ` (+${money(Number(option.price_adjustment))})`
                              : ""
                          }`,
                      )
                      .join("<br />")}
                  </div>`
                : ""
            }
            ${
              item.special_instructions
                ? `<div style="color: #6B7280; font-size: 13px; font-style: italic; margin-top: 6px;">
                    Instructions: ${escapeHtml(item.special_instructions)}
                  </div>`
                : ""
            }
          </td>
          <td align="right" valign="top" style="padding: 14px 0; border-bottom: 1px solid #E5E0D8; white-space: nowrap;">
            <strong>${money(Number(item.line_subtotal))}</strong>
          </td>
        </tr>
      `,
    )
    .join("");

  const { data, error } = await resend.emails.send({
    from: "Remedios by Tutie <orders@remediosbytutie.com>",
    to: [order.customer_email],
    subject: `Your Remedios order receipt — ${order.order_number}`,
    html: `
      <div style="background: #FAF6EE; padding: 32px 12px; font-family: Arial, Helvetica, sans-serif; color: #25313A;">
        <div style="max-width: 600px; margin: 0 auto; background: #FFFFFF; border: 1px solid #E5E0D8; border-radius: 16px; overflow: hidden;">
          <div style="background: #FFFFFF; width: 112px; height: 112px; border-radius: 50%; margin: 0 auto 16px; display: flex; align-items: center; justify-content: center;">
  <img
    src="https://www.remediosbytutie.com/Remedios.png"
    alt="Remedios by Tutie"
    width="88"
    height="88"
    style="display: block; width: 88px; height: 88px; object-fit: contain; margin: auto;"
  />
</div>
            <h1 style="margin: 0; color: #FFFFFF; font-size: 24px;">Thank you for your order!</h1>
            <p style="margin: 10px 0 0; color: #FFFFFF; font-size: 14px;">
              Your payment has been received.
            </p>
          </div>

          <div style="padding: 28px 24px;">
            <div style="background: #FAF6EE; border-radius: 12px; padding: 18px; text-align: center;">
              <div style="font-size: 11px; letter-spacing: 2px; color: #6B7280;">ORDER NUMBER</div>
              <div style="margin-top: 6px; font-size: 22px; font-weight: bold; color: #095E8E;">
                ${escapeHtml(order.order_number)}
              </div>
            </div>

            <h2 style="font-size: 17px; margin: 28px 0 10px;">Order information</h2>
            <p style="margin: 5px 0; font-size: 14px;">${escapeHtml(order.customer_name)}</p>
            <p style="margin: 5px 0; font-size: 14px;">${escapeHtml(order.customer_email)}</p>

            <h2 style="font-size: 17px; margin: 28px 0 10px;">Your order</h2>
            <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
              <tbody>${itemRows}</tbody>
            </table>

            <div style="margin-top: 22px; font-size: 14px;">
              <div style="display: flex; justify-content: space-between; margin: 10px 0;">
                <span>Subtotal</span><span>${money(Number(order.subtotal))}</span>
              </div>
              <div style="display: flex; justify-content: space-between; margin: 10px 0;">
                <span>Tax</span><span>${money(Number(order.tax_total))}</span>
              </div>
              ${
                Number(order.delivery_fee) > 0
                  ? `<div style="display: flex; justify-content: space-between; margin: 10px 0;">
                      <span>Delivery fee</span><span>${money(Number(order.delivery_fee))}</span>
                    </div>`
                  : ""
              }
              <div style="border-top: 1px solid #E5E0D8; margin-top: 16px; padding-top: 16px; display: flex; justify-content: space-between; font-size: 17px; font-weight: bold;">
                <span>Total paid</span>
                <span style="color: #095E8E;">${money(Number(order.total))}</span>
              </div>
            </div>

            <div style="border-top: 1px dashed #E5E0D8; margin: 28px 0;"></div>

            <h2 style="font-size: 17px; margin: 0 0 12px;">
              ${order.fulfillment_type === "pickup" ? "Pickup details" : "Delivery details"}
            </h2>
            <div style="font-size: 14px; line-height: 1.7;">
              ${fulfillmentDetails}
            </div>

            <p style="margin-top: 32px; text-align: center; font-size: 13px; color: #6B7280;">
              Thank you for supporting Remedios by Tutie!
            </p>
            <p style="text-align: center; font-size: 12px; color: #9CA3AF;">
              <a href="https://remediosbytutie.com" style="color: #095E8E; text-decoration: none;">
                remediosbytutie.com
              </a>
            </p>
          </div>
        </div>
      </div>
    `,
  });

  if (error) {
    throw new Error(`Resend error: ${error.message}`);
  }

  return data;
}
