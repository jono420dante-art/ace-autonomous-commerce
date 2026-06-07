import { getProducts } from "../../lib/supabase.js";
import ProductCard from "../../components/ProductCard.js";

export const metadata = { title: "Products — {{STORE_NAME}}" };

export default async function ProductsPage() {
  const products = await getProducts();
  return (
    <main style={{ maxWidth: 980, margin: "0 auto", padding: "3rem 1.5rem", fontFamily: "system-ui" }}>
      <h1>{{STORE_NAME}} — Products</h1>
      <p style={{ color: "#666" }}>Our best {{NICHE}}.</p>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))",
          gap: "1.25rem",
          marginTop: "2rem",
        }}
      >
        {products.map((p) => (
          <ProductCard key={p.id} product={p} />
        ))}
      </div>
    </main>
  );
}
