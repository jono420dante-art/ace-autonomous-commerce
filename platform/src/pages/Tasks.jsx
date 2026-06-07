import { useEffect, useState } from "react";
import { api } from "../lib/api";

export default function Tasks() {
  const [tasks, setTasks] = useState([]);
  const [msg, setMsg] = useState("");
  const [title, setTitle] = useState("");

  const load = () => api.tasks().then((r) => setTasks(r.tasks || [])).catch(() => {});

  useEffect(() => {
    load();
    const t = setInterval(load, 8000);
    return () => clearInterval(t);
  }, []);

  const run = async (id) => {
    setMsg(`Running ${id}…`);
    try {
      const r = await api.runTask(id);
      setMsg(r.ok ? "Task completed" : r.result?.error || "Failed");
      load();
    } catch (e) {
      setMsg(e.message);
    }
  };

  const generate = async () => {
    setMsg("Generating from hot signals…");
    const r = await api.generateTasks();
    setMsg(`Created ${r.created} tasks`);
    load();
  };

  const add = async () => {
    if (!title.trim()) return;
    await api.createTask({ title, type: "manual", priority: "normal" });
    setTitle("");
    load();
  };

  const statusColor = (s) =>
    s === "done" ? "var(--lime)" : s === "running" ? "var(--cyan)" : s === "failed" ? "var(--danger)" : "var(--orange)";

  return (
    <>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
        <h1 className="page-title" style={{ margin: 0 }}>TASK QUEUE</h1>
        <button className="btn primary" onClick={generate}>Auto-Generate from Signals</button>
      </div>
      {msg && <p style={{ color: "var(--lime)", fontFamily: "var(--font-mono)", fontSize: "0.75rem", marginBottom: "1rem" }}>{msg}</p>}

      <div style={{ display: "flex", gap: "0.5rem", marginBottom: "1rem" }}>
        <input className="input" placeholder="New task title…" value={title} onChange={(e) => setTitle(e.target.value)} />
        <button className="btn" onClick={add}>Add</button>
      </div>

      <table>
        <thead>
          <tr><th>Task</th><th>Type</th><th>Priority</th><th>Status</th><th>Action</th></tr>
        </thead>
        <tbody>
          {tasks.map((t) => (
            <tr key={t.id}>
              <td style={{ color: "var(--lime)" }}>{t.title}</td>
              <td>{t.type}</td>
              <td>{t.priority}</td>
              <td style={{ color: statusColor(t.status) }}>{t.status}</td>
              <td>
                {t.status === "queued" && (
                  <button className="btn" onClick={() => run(t.id)}>Run</button>
                )}
              </td>
            </tr>
          ))}
          {!tasks.length && (
            <tr><td colSpan={5} style={{ color: "var(--muted)" }}>No tasks — click Auto-Generate or add manually</td></tr>
          )}
        </tbody>
      </table>
    </>
  );
}
