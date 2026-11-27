import {
  BrowserRouter,
  Link,
  Route,
  Routes,
  useLocation,
} from "react-router-dom";
import { useEffect } from "react";
import { AuthProvider } from "./context/AuthContext";
import { ToastProvider } from "./components/ui";
import { PortalLayout, Protected, PublicLayout } from "./components/layout";
import { Home } from "./pages/Home";
import { AuthPage } from "./pages/Auth";
import { Dashboard } from "./pages/Dashboard";
import { ServicesPage, SchedulesPage } from "./pages/Catalog";
import { BookingPage } from "./pages/Booking";
import { AppointmentsPage } from "./pages/Appointments";
import { NotificationsPage, ProfilePage, UsersPage } from "./pages/Records";
function NavigationEffects() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
    document.title =
      "BHCare | " +
      (pathname.split("/").filter(Boolean).at(-1)?.replaceAll("-", " ") ??
        "Barangay Health Center");
  }, [pathname]);
  return null;
}
export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ToastProvider>
          <NavigationEffects />
          <Routes>
            <Route element={<PublicLayout />}>
              <Route index element={<Home />} />
              <Route
                path="login"
                element={<AuthPage key="login" mode="login" />}
              />
              <Route
                path="register"
                element={<AuthPage key="register" mode="register" />}
              />
              <Route
                path="forgot-password"
                element={<AuthPage key="forgot" mode="forgot" />}
              />
              <Route
                path="reset-password"
                element={<AuthPage key="reset" mode="reset" />}
              />
            </Route>
            <Route element={<Protected />}>
              <Route path="portal" element={<PortalLayout />}>
                <Route index element={<Dashboard />} />
                <Route path="services" element={<ServicesPage />} />
                <Route path="appointments" element={<AppointmentsPage />} />
                <Route path="notifications" element={<NotificationsPage />} />
                <Route path="profile" element={<ProfilePage />} />
                <Route element={<Protected roles={["Patient"]} />}>
                  <Route path="book" element={<BookingPage />} />
                </Route>
                <Route element={<Protected roles={["Staff", "Admin"]} />}>
                  <Route path="schedules" element={<SchedulesPage />} />
                </Route>
                <Route element={<Protected roles={["Admin"]} />}>
                  <Route path="users" element={<UsersPage />} />
                </Route>
              </Route>
            </Route>
            <Route
              path="*"
              element={
                <div className="container section">
                  <h1>Page not found</h1>
                  <p>This page is not available.</p>
                  <Link className="button" to="/">
                    Back to home
                  </Link>
                </div>
              }
            />
          </Routes>
        </ToastProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
