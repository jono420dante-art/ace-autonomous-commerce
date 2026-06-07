import Link from "next/link";

export const metadata = {
  title: "{{STORE_NAME}}",
  description: "{{TAGLINE}}",
};

export default function HomePage() {
  return (
    <main style={{ maxWidth: 880, margin: "0 auto", padding: "4rem 1.5rem", fontFamily: "system-ui" }}>
      <h1 style={{ fontSize: "2.75rem", marginBottom: "0.5rem" }}>{{STORE_NAME}}</h1>
      <p style={{ fontSize: "1.25rem", color: "#555" }}>{{TAGLINE}}</p>
      <p style={{ marginTop: "1.5rem", color: "#777" }}>
        Curated {{NICHE}} for people with taste.
      </p>
      <div style={{ marginTop: "2rem", display: "flex", gap: "1rem" }}>
        <Link href="/products" style={btn}>Shop products</Link>
        <Link href="/cart" style={{ ...btn, background: "#111" }}>View cart</Link>
      </div>
    </main>
  );
}

const btn = {
  display: "inline-block",
  padding: "0.75rem 1.25rem",
  borderRadius: 8,
  background: "#2563eb",
  color: "white",
  textDecoration: "none",
};
