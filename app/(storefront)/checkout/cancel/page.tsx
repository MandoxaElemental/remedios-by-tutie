import Link from "next/link";
import { ArrowLeft, Clock, ShoppingBag } from "lucide-react";

export default function CheckoutCancelPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#FAF6EE] px-4 py-12">
      <div className="w-full max-w-lg rounded-2xl border border-[#E5E0D8] bg-white p-8 text-center shadow-sm sm:p-10">
        {/* Brand */}
        <div>
          <p className="text-2xl font-bold tracking-wide text-[#095E8E]">
            REMEDIOS
          </p>
          <p className="text-xs tracking-[0.25em] text-[#317DA2]">BY TUTIE</p>
        </div>

        {/* Icon */}
        <div className="mx-auto mt-9 flex h-16 w-16 items-center justify-center rounded-full bg-[#FFF4E5]">
          <Clock className="h-8 w-8 text-[#D9A13A]" />
        </div>

        {/* Message */}
        <h1 className="mt-6 text-2xl font-semibold text-[#25313A]">
          Your checkout wasn't completed
        </h1>

        <p className="mt-3 text-sm leading-6 text-gray-500">
          No worries! Your order payment hasn't been completed. Your selections
          may still be available, so you can return to checkout whenever you're
          ready.
        </p>

        {/* Actions */}
        <div className="mt-8 flex flex-col gap-3">
          <Link
            href="/cart"
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#095E8E] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#074B72]"
          >
            <ShoppingBag className="h-4 w-4" />
            Return to cart
          </Link>

          <Link
            href="/"
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-[#E5E0D8] px-6 py-3 text-sm font-semibold text-[#25313A] transition hover:bg-[#FAF6EE]"
          >
            <ArrowLeft className="h-4 w-4" />
            Continue shopping
          </Link>
        </div>

        {/* Reassurance */}
        <p className="mt-8 text-xs leading-5 text-gray-400">
          If you believe you were charged, please contact us before attempting
          another payment. Thank you for supporting Remedios by Tutie!
        </p>
      </div>
    </main>
  );
}
