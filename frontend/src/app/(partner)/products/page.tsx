import type { Metadata } from "next";
import { djangoGet } from "@/lib/django";

export const metadata: Metadata = { title: "Products | Holdfast" };

type Product = { id: number; sku: string; name: string; price: string; available: number };

export default async function ProductsPage() {
  const products = await djangoGet<Product[]>("products/");

  return (
    <>
      <h1 className="text-2xl font-semibold">Products</h1>
      <table className="mt-4 w-full text-left">
        <thead>
          <tr className="border-b border-field">
            <th scope="col" className="py-2 pr-3 font-medium">SKU</th>
            <th scope="col" className="py-2 pr-3 font-medium">Name</th>
            <th scope="col" className="py-2 pr-3 text-right font-medium">Price</th>
            <th scope="col" className="py-2 text-right font-medium">Available</th>
          </tr>
        </thead>
        <tbody>
          {products.map((product) => (
            <tr key={product.id} className="border-b border-line align-top">
              <td className="py-3 pr-3">{product.sku}</td>
              <td className="py-3 pr-3">{product.name}</td>
              <td className="py-3 pr-3 text-right">{product.price}</td>
              <td className="py-3 text-right">{product.available}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
