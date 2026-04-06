import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AppShell } from "@/components/AppShell";
import { CuttingResults } from "@/pages/CuttingResults";
import { Dashboard } from "@/pages/Dashboard";
import { ProjectEditor } from "@/pages/ProjectEditor";

export default function App() {
  return (
    <BrowserRouter>
      <AppShell>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/project/:id" element={<ProjectEditor />} />
          <Route path="/project/:id/cutting" element={<CuttingResults />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AppShell>
    </BrowserRouter>
  );
}
