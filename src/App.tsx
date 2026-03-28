import { lazy, Suspense } from "react";
import { Routes, Route, Navigate } from "react-router";
import { AuthProvider } from "@/contexts/AuthContext";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { Layout } from "@/components/Layout";

// Route-level code splitting — LoginPage pulls in Three.js (~500KB) which
// authenticated users never need. Each chunk loads only when that route is hit.
const LoginPage = lazy(() => import("@/pages/LoginPage").then(m => ({ default: m.LoginPage })));
const RegisterPage = lazy(() => import("@/pages/RegisterPage").then(m => ({ default: m.RegisterPage })));
const AuthCallbackPage = lazy(() => import("@/pages/AuthCallbackPage").then(m => ({ default: m.AuthCallbackPage })));
const DashboardPage = lazy(() => import("@/pages/DashboardPage").then(m => ({ default: m.DashboardPage })));
const EpisodesPage = lazy(() => import("@/pages/EpisodesPage").then(m => ({ default: m.EpisodesPage })));
const EpisodeDetailPage = lazy(() => import("@/pages/EpisodeDetailPage").then(m => ({ default: m.EpisodeDetailPage })));
const NewslettersPage = lazy(() => import("@/pages/NewslettersPage").then(m => ({ default: m.NewslettersPage })));
const InboxPage = lazy(() => import("@/pages/InboxPage").then(m => ({ default: m.InboxPage })));
const DiscoverPage = lazy(() => import("@/pages/DiscoverPage").then(m => ({ default: m.DiscoverPage })));

export default function App() {
  return (
    <AuthProvider>
      <Suspense fallback={null}>
        <Routes>
          {/* Public routes — no layout shell */}
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/auth/callback" element={<AuthCallbackPage />} />

          {/* Protected routes — with layout shell */}
          <Route element={<ProtectedRoute />}>
            <Route element={<Layout />}>
              <Route path="/" element={<Navigate to="/dashboard" replace />} />
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/episodes" element={<EpisodesPage />} />
              <Route path="/episodes/:id" element={<EpisodeDetailPage />} />
              <Route path="/discover" element={<DiscoverPage />} />
              <Route path="/newsletters" element={<NewslettersPage />} />
              <Route path="/inbox" element={<InboxPage />} />
            </Route>
          </Route>

          {/* Fallback — redirect unknown paths to dashboard */}
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </Suspense>
    </AuthProvider>
  );
}
