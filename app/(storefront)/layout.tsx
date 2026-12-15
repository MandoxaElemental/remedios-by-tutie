import { Suspense } from "react";
import StorefrontHeader from "./components/StorefrontHeader";
import StorefrontFooter from "./components/StorefrontFooter";
import { CartProvider } from "./components/CartProvider";

export default function StorefrontLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <CartProvider>
      <StorefrontHeader />

      <Suspense
        fallback={
          <main className="mx-auto w-full max-w-7xl px-6 py-10">
            <p className="text-[#25313A]">Loading...</p>
          </main>
        }
      >
        {children}
      </Suspense>
      <StorefrontFooter />
    </CartProvider>
  );
}
