"use client";

export default function ProductCard({ product }) {
  function addToCart() {
    try {
      const cart = JSON.parse(localStorage.getItem("cart") || "[]");
      const existing = cart.find((i) => i.id === product.id);
      if (existing) existing.qty = (existing.qty || 1) + 1;
      else cart.push({ ...product, qty: 1 });
      localStorage.setItem("cart", JSON.stringify(cart));
    } catch {
      /* ignore storage errors */
    }
  }

  return (
    <div style={{ border: "1px solid #eee", borderRadius: 12, padding: "1rem", background: "#fff" }}>
      <div
        style={{
          height: 140,
          borderRadius: 8,
          background: product.image_url ? `url(${product.image_url}) center/cover` : "#f1f5f9",
        }}
      />
      <h3 style={{ margin: "0.75rem 0 0.25rem" }}>{product.title}</h3>
      <p style={{ color: "#2563eb", fontWeight: 600 }}>
        ${(product.price_cents / 100).toFixed(2)}
      </p>
      <button
        onClick={addToCart}
        style={{ width: "100%", padding: "0.5rem", borderRadius: 8, border: 0, background: "#111", color: "#fff" }}
      >
        Add to cart
      </button>
    </div>
  );
}
