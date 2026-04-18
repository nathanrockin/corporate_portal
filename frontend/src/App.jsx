import { Routes, Route, Navigate } from "react-router-dom";
import Login      from "./pages/Login.jsx";
import Layout     from "./components/Layout.jsx";
import Dashboard  from "./pages/Dashboard.jsx";
import Onboarding from "./pages/Onboarding.jsx";
import Users      from "./pages/Users.jsx";
import Remittance from "./pages/Remittance.jsx";
import Bills      from "./pages/Bills.jsx";
import Bulk       from "./pages/Bulk.jsx";
import FX         from "./pages/FX.jsx";
import WPS        from "./pages/WPS.jsx";
import { useAuth } from "./AuthContext.jsx";

function Protected({ children }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  return children;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route element={<Protected><Layout /></Protected>}>
        <Route path="/"             element={<Navigate to="/dashboard" replace />} />
        <Route path="/dashboard"    element={<Dashboard />} />
        <Route path="/onboarding"   element={<Onboarding />} />
        <Route path="/users"        element={<Users />} />
        <Route path="/remittance"   element={<Remittance />} />
        <Route path="/bills"        element={<Bills />} />
        <Route path="/bulk"         element={<Bulk />} />
        <Route path="/fx"           element={<FX />} />
        <Route path="/wps"          element={<WPS />} />
      </Route>
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}
