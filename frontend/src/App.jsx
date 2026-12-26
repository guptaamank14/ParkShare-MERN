import { lazy, Suspense } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import useAuth from "./hooks/useAuth.js";
import AppLayout from "./components/layout/AppLayout.jsx";
import LoadingState from "./components/common/LoadingState.jsx";

const HomePage = lazy(() => import("./pages/HomePage.jsx"));
const ExplorePage = lazy(() => import("./pages/ExplorePage.jsx"));
const LotDetailsPage = lazy(() => import("./pages/LotDetailsPage.jsx"));
const LoginPage = lazy(() => import("./pages/LoginPage.jsx"));
const RegisterPage = lazy(() => import("./pages/RegisterPage.jsx"));
const MyBookingsPage = lazy(() => import("./pages/MyBookingsPage.jsx"));
const UserDashboardPage = lazy(() => import("./pages/UserDashboardPage.jsx"));
const BookingConfirmationPage = lazy(() => import("./pages/BookingConfirmationPage.jsx"));
const AdminOverviewPage = lazy(() => import("./pages/admin/AdminOverviewPage.jsx"));
const AdminLotsPage = lazy(() => import("./pages/admin/AdminLotsPage.jsx"));
const AdminSlotsPage = lazy(() => import("./pages/admin/AdminSlotsPage.jsx"));
const AdminBookingsPage = lazy(() => import("./pages/admin/AdminBookingsPage.jsx"));
const NotFoundPage = lazy(() => import("./pages/NotFoundPage.jsx"));

function ProtectedRoute({ children, admin = false }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <LoadingState label="Restoring your session" />;
  if (!user) {
    const next = `${location.pathname}${location.search}${location.hash}`;
    return <Navigate to={`/login?next=${encodeURIComponent(next)}`} replace />;
  }
  if (admin && user.role !== "admin") return <Navigate to="/" replace />;
  return children;
}

export default function App() {
  return (
    <Suspense fallback={<LoadingState label="Loading ParkShare page" />}>
      <Routes>
        <Route element={<AppLayout />}>
          <Route index element={<HomePage />} />
          <Route path="parking" element={<ExplorePage />} />
          <Route path="parking/:id" element={<LotDetailsPage />} />
          <Route path="login" element={<LoginPage />} />
          <Route path="register" element={<RegisterPage />} />
          <Route
            path="dashboard"
            element={
              <ProtectedRoute>
                <UserDashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="bookings/me"
            element={
              <ProtectedRoute>
                <MyBookingsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="booking/confirm"
            element={
              <ProtectedRoute>
                <BookingConfirmationPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="admin"
            element={
              <ProtectedRoute admin>
                <AdminOverviewPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="admin/lots"
            element={
              <ProtectedRoute admin>
                <AdminLotsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="admin/lots/:id/slots"
            element={
              <ProtectedRoute admin>
                <AdminSlotsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="admin/bookings"
            element={
              <ProtectedRoute admin>
                <AdminBookingsPage />
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </Suspense>
  );
}
