import type { Metadata } from "next";
import { djangoPageData } from "@/lib/django";
import type { Product } from "@/lib/products";
import { OrderForm } from "./order-form";

export const metadata: Metadata = { title: "Products" };

export default async function ProductsPage() {
  const response = await djangoPageData("products/");
  const products: Product[] = await response.json();

  return (
    <>
      <h1 className="text-2xl font-semibold">Products</h1>
      <OrderForm initialProducts={products} />
    </>
  );
}
