import { Routes, Route } from "react-router-dom";
import Layout from "./components/Layout";
import Dashboard from "./pages/Dashboard";
import Agents from "./pages/Agents";
import Arbitrage from "./pages/Arbitrage";
import Integrations from "./pages/Integrations";
import AgentBuilder from "./pages/AgentBuilder";
import Prompts from "./pages/Prompts";
import Clients from "./pages/Clients";
import Engine from "./pages/Engine";

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Dashboard />} />
        <Route path="agents" element={<Agents />} />
        <Route path="arbitrage" element={<Arbitrage />} />
        <Route path="integrations" element={<Integrations />} />
        <Route path="builder" element={<AgentBuilder />} />
        <Route path="prompts" element={<Prompts />} />
        <Route path="clients" element={<Clients />} />
        <Route path="engine" element={<Engine />} />
      </Route>
    </Routes>
  );
}
