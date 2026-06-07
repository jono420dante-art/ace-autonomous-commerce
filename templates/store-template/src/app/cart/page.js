"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

export default function CartPage() {
  const [items, setItems] = useState([]);

  useEffect(() => {
    try {
      setItems(JSON.parse(localStorage.getItem("cart") || "[]"));
    } catch {
      setItems([]);
    }
  }, []);

  const total = items.reduce((s, i) => s + i.price_cents * (i.qty || 1), 0);

  return (
    <main style={{ maxWidth: 720, margin: "0 auto", padding: "3rem 1.5rem", fontFamily: "system-ui" }}>
      <h1>Your cart — {{STORE_NAME}}</h1>
      {items.length === 0 ? (
        <p>Your cart is empty. <Link href="/products">Browse products</Link>.</p>
      ) : (
        <>
          <ul>
            {items.map((i) => (
              <li key={i.id}>
                {i.title} — ${(i.price_cents / 100).toFixed(2)} × {i.qty || 1}
              </li>
            ))}
          </ul>
          <p style={{ fontWeight: 600 }}>Total: ${(total / 100).toFixed(2)}</p>
          <Link href="/checkout" style={{ color: "#2563eb" }}>Proceed to checkout →</Link>
        </>
      )}
    </main>
  );
}
