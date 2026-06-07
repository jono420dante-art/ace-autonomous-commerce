"use client";

import { useState } from "react";

export default function CheckoutPage() {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState("");

  async function handleCheckout(e) {
    e.preventDefault();
    setStatus("Creating secure checkout…");
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, storeId: "{{STORE_ID}}" }),
      });
      const data = await res.json();
      if (data.url) window.location.href = data.url;
      else setStatus("Could not start checkout.");
    } catch {
      setStatus("Network error.");
    }
  }

  return (
    <main style={{ maxWidth: 520, margin: "0 auto", padding: "3rem 1.5rem", fontFamily: "system-ui" }}>
      <h1>Checkout — {{STORE_NAME}}</h1>
      <p style={{ color: "#666" }}>Secure payment powered by Stripe.</p>
      <form onSubmit={handleCheckout} style={{ display: "grid", gap: "1rem", marginTop: "1.5rem" }}>
        <input
          type="email"
          required
          placeholder="you@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          style={{ padding: "0.75rem", borderRadius: 8, border: "1px solid #ccc" }}
        />
        <button type="submit" style={{ padding: "0.75rem", borderRadius: 8, background: "#2563eb", color: "white", border: 0 }}>
          Pay now
        </button>
      </form>
      {status && <p style={{ marginTop: "1rem" }}>{status}</p>}
    </main>
  );
}
