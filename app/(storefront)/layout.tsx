import StorefrontHeader from "./components/StorefrontHeader";
import { CartProvider } from "./components/CartProvider";

export default function StorefrontLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <CartProvider>
      <StorefrontHeader />
      {children}
    </CartProvider>
  );
}
