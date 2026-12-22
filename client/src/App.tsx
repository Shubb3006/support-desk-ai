import { BrowserRouter, Route, Routes } from "react-router-dom";
import DashboardLayout from "./layout/DashboardLayout";
import LoginPage from "./pages/LoginPage";
import LandingPage from "./pages/LandingPage";
import RegisterPage from "./pages/RegisterPage";
import DocumentsPage from "./pages/DocumentsPage";
import WidgetsPage from "./pages/WidgetsPage";
import ConversationsPage from "./pages/ConversationsPage";
import UsersPage from "./pages/UserPage";
import OverviewPage from "./pages/OverviewPage";
import { useAppDispatch } from "./store/hooks";
import { useEffect } from "react";
import { fetchMe, logout } from "./store/authSlice";
import ProtectedRoute from "./components/ProtectedRoute";
import RoleRoute, { HomeRedirect } from "./components/RoleRoute";

export default function App() {
  const dispatch = useAppDispatch();

  useEffect(() => {
    const token = localStorage.getItem("token");

    if (!token) {
      dispatch(logout()); // no token → definitely not logged in
      return;
    }

    dispatch(fetchMe())
      .unwrap() // turns the thunk result into a normal promise we can catch
      .catch(() => {
        localStorage.removeItem("token"); // token was invalid/expired → delete it
      });
  }, [dispatch]);


  return (
    <BrowserRouter>
      <Routes>
        {/* Public pages: no sidebar */}
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />

        {/* Dashboard pages: all share the sidebar layout */}
        <Route element={<ProtectedRoute />}>
          <Route element={<DashboardLayout />}>
            {/* admins only — agents are sent to /conversations */}
            <Route element={<RoleRoute allow={["admin"]} />}>
              <Route path="/overview" element={<OverviewPage />} />
              <Route path="/documents" element={<DocumentsPage />} />
              <Route path="/widgets" element={<WidgetsPage />} />
              <Route path="/users" element={<UsersPage />} />
            </Route>

            {/* admins and agents */}
            <Route path="/conversations" element={<ConversationsPage />} />
          </Route>

          {/* any unknown URL → the right home page for this role */}
          <Route path="*" element={<HomeRedirect />} />
        </Route>
      </Routes>
    </BrowserRouter >
  );
}