import React, { Suspense, lazy } from "react";
import { BrowserRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { AuthProvider, useAuth } from "@/lib/auth";
import { ThemeProvider } from "@/lib/theme";
import { PwaProvider } from "@/lib/pwa";
import { ToastProvider } from "@/lib/toast";
import { TransferProvider } from "@/lib/transfers";
import { AuthPage } from "@/features/AuthPage";

const CloudDrivePage = lazy(() =>
  import("@/features/CloudDrivePage").then((m) => ({ default: m.CloudDrivePage }))
);
const AdminPanelPage = lazy(() =>
  import("@/features/AdminPanelPage").then((m) => ({ default: m.AdminPanelPage }))
);

function RouteFallback() {
  return (
    <div className="min-h-screen bg-[#F8FAFD] flex items-center justify-center text-[14px] text-gray-500">
      Loading PocketNode...
    </div>
  );
}

function RequireAuth({ children, adminOnly = false }) {
  const { loading, authenticated, isAdmin } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F8FAFD] flex items-center justify-center text-[14px] text-gray-500">
        Loading PocketNode...
      </div>
    );
  }

  if (!authenticated) {
    return <Navigate to={adminOnly ? "/admin-login" : "/login"} replace />;
  }

  if (adminOnly && !isAdmin) {
    return <Navigate to="/vault/home" replace />;
  }

  return children;
}

/** Legacy /drive/*, /drive/files/<dir> links map onto the canonical /vault/* routes. */
function LegacyDriveRedirect() {
  const { pathname, search } = useLocation();
  const suffix = pathname.replace(/^\/drive/, "");
  let target = "/vault/home";
  if (suffix.startsWith("/files")) {
    target = `/vault${suffix}`;
  } else if (["/photos", "/recent", "/starred", "/settings", "/home"].includes(suffix)) {
    target = `/vault${suffix}`;
  }
  return <Navigate to={`${target}${search}`} replace />;
}

export default function App() {
  return (
    <ToastProvider>
      <PwaProvider>
        <AuthProvider>
        <ThemeProvider>
          <TransferProvider>
            <BrowserRouter>
            <Suspense fallback={<RouteFallback />}>
              <Routes>
                {/* Auth — /register is its own route so browser back returns to sign-in */}
                <Route path="/" element={<AuthPage />} />
                <Route path="/login" element={<AuthPage />} />
                <Route path="/register" element={<AuthPage />} />
                <Route path="/admin-login" element={<AuthPage adminMode />} />

                {/* Cloud Drive — one mounted page, sections/folders come from the URL:
                    /vault/home | /vault/files[/<dir>...] | /vault/photos |
                    /vault/recent | /vault/starred | /vault/settings */}
                <Route path="/vault" element={<Navigate to="/vault/home" replace />} />
                <Route
                  path="/vault/*"
                  element={
                    <RequireAuth>
                      <CloudDrivePage />
                    </RequireAuth>
                  }
                />
                <Route path="/drive/*" element={<LegacyDriveRedirect />} />
                <Route path="/drive" element={<LegacyDriveRedirect />} />
                <Route path="/music" element={<Navigate to="/vault/home" replace />} />

                {/* Admin — likewise URL-driven sections:
                    /admin/dashboard | /admin/users | /admin/storage | /admin/settings */}
                <Route path="/admin" element={<Navigate to="/admin/dashboard" replace />} />
                <Route
                  path="/admin/*"
                  element={
                    <RequireAuth adminOnly>
                      <AdminPanelPage />
                    </RequireAuth>
                  }
                />

                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Suspense>
          </BrowserRouter>
          </TransferProvider>
        </ThemeProvider>
        </AuthProvider>
      </PwaProvider>
    </ToastProvider>
  );
}
