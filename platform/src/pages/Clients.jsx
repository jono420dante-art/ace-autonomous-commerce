import { useEffect, useState } from "react";
import { api } from "../lib/api";

export default function Clients() {
  const [clients, setClients] = useState([]);
  const [products, setProducts] = useState([]);

  useEffect(() => {
    Promise.all([api.clients(), api.products()])
      .then(([c, p]) => {
        setClients(Array.isArray(c) ? c : c.clients || []);
        setProducts(Array.isArray(p) ? p : p.products || []);
      })
      .catch(() => {});
  }, []);

  return (
    <>
      <h1 className="page-title">CLIENTS & PRODUCTS</h1>
      <div className="grid grid-2">
        <div className="card">
          <div className="card-label">Deployed Stores</div>
          <table>
            <thead><tr><th>Name</th><th>Niche</th><th>Status</th></tr></thead>
            <tbody>
              {clients.map((c, i) => (
                <tr key={i}>
                  <td style={{ color: "var(--lime)" }}>{c.name || c.storeName}</td>
                  <td>{c.niche}</td>
                  <td>{c.status || "active"}</td>
                </tr>
              ))}
              {clients.length === 0 && <tr><td colSpan={3} style={{ color: "var(--muted)" }}>No clients — run research-niche</td></tr>}
            </tbody>
          </table>
        </div>
        <div className="card">
          <div className="card-label">Research Pipeline</div>
          <table>
            <thead><tr><th>Product</th><th>ROI</th><th>Source</th></tr></thead>
            <tbody>
              {products.slice(0, 15).map((p, i) => (
                <tr key={i}>
                  <td>{p.name || p.title}</td>
                  <td style={{ color: (p.roi || 0) > 50 ? "var(--lime)" : "var(--orange)" }}>{p.roi}%</td>
                  <td>{p.source}</td>
                </tr>
              ))}
              {products.length === 0 && <tr><td colSpan={3} style={{ color: "var(--muted)" }}>No products yet</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
