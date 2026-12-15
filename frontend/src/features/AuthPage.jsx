import React, { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Download, Eye, EyeOff, Lock, Server, Shield, User, X } from "lucide-react";
import { BackButton } from "@/components/BackButton";
import { CloudLogo } from "@/components/BrandLogo";
import { apiJson, getBackendBase, useAuth } from "@/lib/auth";
import { usePwa } from "@/lib/pwa";
import { useToast } from "@/lib/toast";

function asSentence(message) {
  const text = String(message || "").trim();
  if (!text) return "Something went wrong. Please try again.";
  const capitalized = text.charAt(0).toUpperCase() + text.slice(1);
  return /[.!?]$/.test(capitalized) ? capitalized : `${capitalized}.`;
}

export function AuthPage({ adminMode = false }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { authenticated, isAdmin, loading, allowRegistration, login, register } = useAuth();
  const { isStandalone, promptInstall } = usePwa();
  const { showToast } = useToast();

  // Sign-in vs register is a real route (/login, /register) so browser
  // back returns from Register to Sign In, and links are shareable.
  const tab = !adminMode && location.pathname === "/register" ? "register" : "login";
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [showRecoveryHelp, setShowRecoveryHelp] = useState(false);
  const [serverOnline, setServerOnline] = useState(null);
  const [showServerCfg, setShowServerCfg] = useState(false);
  const [backendInput, setBackendInput] = useState(() => getBackendBase());

  useEffect(() => {
    let active = true;
    apiJson("/api/status")
      .then((d) => {
        if (active) setServerOnline(d?.status === "online");
      })
      .catch(() => {
        if (active) setServerOnline(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // /register is a real route now — bounce back to sign-in when registration is off.
  useEffect(() => {
    if (!loading && tab === "register" && !allowRegistration) {
      navigate("/login", { replace: true });
    }
  }, [loading, tab, allowRegistration, navigate]);

  useEffect(() => {
    if (!loading && authenticated) {
      if (adminMode && isAdmin) {
        navigate("/admin/dashboard", { replace: true });
      } else if (!adminMode) {
        navigate(isAdmin ? "/admin/dashboard" : "/vault/home", { replace: true });
      }
    }
  }, [loading, authenticated, isAdmin, adminMode, navigate]);

  const clearFieldError = (field) =>
    setFieldErrors((prev) => (prev[field] ? { ...prev, [field]: "" } : prev));

  const switchTab = (nextTab) => {
    navigate(nextTab === "register" ? "/register" : "/login");
  };

  useEffect(() => {
    setError("");
    setFieldErrors({});
    setShowRecoveryHelp(false);
  }, [tab]);

  const validate = () => {
    const errors = {};
    const isRegistering = tab === "register" && !adminMode;

    if (!username.trim()) {
      errors.username = "Enter your username.";
    } else if (isRegistering && !/^[A-Za-z0-9._-]{3,32}$/.test(username.trim())) {
      errors.username = "Username must be 3-32 characters (letters, digits, ., _, -).";
    }

    if (!password) {
      errors.password = "Enter your password.";
    } else if (isRegistering && (!password.trim() || password.length < 8)) {
      errors.password = "Password must be at least 8 characters.";
    }

    if (isRegistering) {
      if (!confirmPassword) {
        errors.confirmPassword = "Re-enter your password.";
      } else if (confirmPassword !== password) {
        errors.confirmPassword = "The passwords do not match.";
      }
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (!validate()) return;

    setSubmitting(true);
    try {
      if (tab === "register" && !adminMode) {
        const res = await register(username.trim(), password, confirmPassword);
        showToast(`Account created for ${res.user}`, "success");
        navigate("/vault/home", { replace: true });
      } else {
        const res = await login(username.trim(), password);
        showToast(`Signed in as ${res.user}`, "success");
        if (adminMode && res.role !== "admin") {
          navigate("/vault/home", { replace: true });
        } else {
          navigate(res.role === "admin" ? "/admin/dashboard" : "/vault/home", { replace: true });
        }
      }
    } catch (err) {
      const raw = err.message || "Authentication failed.";
      if (/invalid username or password/i.test(raw)) {
        setError("The username or password you entered is incorrect.");
      } else if (/already exists/i.test(raw)) {
        setFieldErrors({ username: "An account with this username already exists." });
      } else if (/username must be/i.test(raw)) {
        setFieldErrors({
          username: "Username must be 3-32 characters (letters, digits, ., _, -).",
        });
      } else if (/passwords do not match/i.test(raw)) {
        setFieldErrors({ confirmPassword: "The passwords do not match." });
      } else if (/password must be/i.test(raw)) {
        setFieldErrors({ password: "Password must be at least 8 characters." });
      } else {
        setError(asSentence(raw));
      }
    } finally {
      setSubmitting(false);
    }
  };

  const saveBackendUrl = () => {
    const clean = backendInput.trim().replace(/\/+$/, "");
    if (clean) {
      localStorage.setItem("pn_backend_url", clean);
    } else {
      localStorage.removeItem("pn_backend_url");
    }
    showToast("Server URL updated", "success");
    window.location.reload();
  };

  const isRegistering = tab === "register" && !adminMode;
  const heading = adminMode
    ? "Admin Sign In"
    : isRegistering
    ? "Create Account"
    : "Sign In";
  const subheading = adminMode
    ? "Administrator account required."
    : isRegistering
    ? "Create an account."
    : "Sign in to continue.";

  return (
    <div className="pn-page-in relative min-h-dvh bg-[#F8FAFC] flex flex-col items-center justify-center p-4 sm:p-6">
      {/* Back arrow — from Register / Admin Sign In back to regular Sign In */}
      {(adminMode || isRegistering) && (
        <div className="absolute top-4 left-4 z-10 bg-white border border-gray-200 shadow-sm rounded-full">
          <BackButton fallback="/login" label="Back to sign in" className="m-0.5" />
        </div>
      )}
      <div className="w-full max-w-[720px] bg-white rounded-3xl shadow-xl border border-gray-200 overflow-hidden grid grid-cols-1 lg:grid-cols-2">
        {/* Left Brand Column */}
        <div className="bg-[#F0F6FF] p-5 sm:p-9 flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-gray-200">
          <div>
            <div className="inline-flex items-center gap-3">
              <CloudLogo className="w-11 h-9" />
              <span className="text-[22px] font-bold text-[#111827]">
                PocketNode
              </span>
            </div>
          </div>

          <div className="mt-6 pt-5 border-t border-blue-200/60 space-y-3">
            <div className="flex items-center justify-between text-[12.5px]">
              <span className="inline-flex items-center gap-2 font-medium text-gray-700">
                <span
                  className={`w-2 h-2 rounded-full ${
                    serverOnline === true
                      ? "bg-emerald-500"
                      : serverOnline === false
                      ? "bg-red-500"
                      : "bg-gray-400"
                  }`}
                />
                {serverOnline === true
                  ? "Server Online"
                  : serverOnline === false
                  ? "Server Offline"
                  : "Checking server..."}
              </span>

              <button
                type="button"
                onClick={() => setShowServerCfg(true)}
                className="inline-flex items-center gap-1 text-[#1A73E8] hover:underline font-medium cursor-pointer"
              >
                <Server className="w-3.5 h-3.5" />
                <span>Server</span>
              </button>
            </div>

            {!isStandalone && (
              <button
                type="button"
                onClick={promptInstall}
                className="w-full h-9 px-3 rounded-xl bg-white hover:bg-blue-50/70 border border-blue-200/80 text-[#1A73E8] text-[13px] font-semibold flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <Download className="w-4 h-4" />
                <span>Install Web App</span>
              </button>
            )}
          </div>
        </div>

        {/* Center Sign In Form */}
        <div className="p-5 sm:p-9 flex flex-col justify-center">
          <h1 className="text-[22px] font-bold tracking-tight text-[#111827]">{heading}</h1>
          <p className="mt-1 text-[13.5px] text-gray-500">{subheading}</p>

          {error && (
            <div
              role="alert"
              className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-[13px] text-red-700"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
            <div>
              <label htmlFor="username" className="sr-only">
                Username
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="username"
                  type="text"
                  required
                  autoComplete="username"
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value);
                    clearFieldError("username");
                  }}
                  placeholder="Username"
                  className={`w-full h-11 pl-10 pr-3.5 rounded-xl bg-white border text-[14px] text-gray-900 outline-none focus:border-[#1A73E8] focus:ring-2 focus:ring-[#1A73E8]/20 ${
                    fieldErrors.username ? "border-red-500" : "border-gray-300"
                  }`}
                />
              </div>
              {fieldErrors.username && (
                <p className="mt-1.5 text-[12.5px] text-red-600">{fieldErrors.username}</p>
              )}
            </div>

            <div>
              <label htmlFor="password" className="sr-only">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  required
                  autoComplete={isRegistering ? "new-password" : "current-password"}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    clearFieldError("password");
                  }}
                  placeholder="Password"
                  className={`w-full h-11 pl-10 pr-10 rounded-xl bg-white border text-[14px] text-gray-900 outline-none focus:border-[#1A73E8] focus:ring-2 focus:ring-[#1A73E8]/20 ${
                    fieldErrors.password ? "border-red-500" : "border-gray-300"
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-0 top-0 w-10 h-11 flex items-center justify-center text-gray-400 hover:text-gray-700 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {fieldErrors.password && (
                <p className="mt-1.5 text-[12.5px] text-red-600">{fieldErrors.password}</p>
              )}
            </div>

            {isRegistering && (
              <div>
                <label htmlFor="confirm-password" className="sr-only">
                  Confirm Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="confirm-password"
                    type={showConfirmPassword ? "text" : "password"}
                    required
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      clearFieldError("confirmPassword");
                    }}
                    placeholder="Confirm password"
                    className={`w-full h-11 pl-10 pr-10 rounded-xl bg-white border text-[14px] text-gray-900 outline-none focus:border-[#1A73E8] focus:ring-2 focus:ring-[#1A73E8]/20 ${
                      fieldErrors.confirmPassword ? "border-red-500" : "border-gray-300"
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((v) => !v)}
                    aria-label={showConfirmPassword ? "Hide confirm password" : "Show confirm password"}
                    className="absolute right-0 top-0 w-10 h-11 flex items-center justify-center text-gray-400 hover:text-gray-700 cursor-pointer"
                  >
                    {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {fieldErrors.confirmPassword && (
                  <p className="mt-1.5 text-[12.5px] text-red-600">{fieldErrors.confirmPassword}</p>
                )}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full h-11 rounded-xl bg-[#1A73E8] hover:bg-[#1557B0] disabled:opacity-60 text-white font-semibold text-[14.5px] shadow-sm shadow-blue-600/20 transition-colors cursor-pointer"
            >
              {submitting
                ? isRegistering
                  ? "Creating account..."
                  : "Signing in..."
                : isRegistering
                ? "Create Account"
                : "Sign In"}
            </button>
          </form>

          <div className="mt-5 text-center space-y-2">
            {!adminMode && allowRegistration ? (
              <p className="text-[13px] text-gray-500">
                {isRegistering ? "Already have an account? " : "Don't have an account? "}
                <button
                  type="button"
                  onClick={() => switchTab(isRegistering ? "login" : "register")}
                  className="font-semibold text-[#1A73E8] hover:underline cursor-pointer"
                >
                  {isRegistering ? "Sign In" : "Create account"}
                </button>
              </p>
            ) : (
              <p className="text-[12.5px] text-gray-500">
                Don&apos;t have an account? Contact your PocketNode admin.
              </p>
            )}

            <button
              type="button"
              onClick={() => setShowRecoveryHelp((v) => !v)}
              className="text-[12.5px] font-medium text-[#1A73E8] hover:underline cursor-pointer"
            >
              Forgot password?
            </button>

            <p className="text-[12.5px] text-gray-500">
              {adminMode ? (
                <>
                  Not an administrator?{" "}
                  <button
                    type="button"
                    onClick={() => navigate("/login")}
                    className="font-semibold text-[#1A73E8] hover:underline cursor-pointer"
                  >
                    User Sign In
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => navigate("/admin-login")}
                  className="inline-flex items-center gap-1.5 font-semibold text-[#1A73E8] hover:underline cursor-pointer"
                >
                  <Shield className="w-3.5 h-3.5" />
                  <span>Admin Sign In</span>
                </button>
              )}
            </p>

            {showRecoveryHelp && (
              <p className="text-[12px] text-gray-600 bg-blue-50/70 rounded-xl p-2.5 text-left">
                Passwords are stored locally on your server. Ask the server owner to reset your
                account or check <code className="font-mono">.env</code> on the host.
              </p>
            )}
          </div>
        </div>

      </div>

      {/* Server URL Modal */}
      {showServerCfg && (
        <div
          onClick={() => setShowServerCfg(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-gray-900/40 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl shadow-xl border border-gray-200 max-w-md w-full p-6"
          >
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-[16px] font-bold text-gray-900">Backend Server URL</h3>
              <button
                type="button"
                onClick={() => setShowServerCfg(false)}
                className="p-1.5 rounded-lg text-gray-400 hover:bg-gray-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-[13px] text-gray-500 mb-3">
              Leave blank to use the same origin, or enter your PocketNode tunnel / LAN URL.
            </p>
            <input
              type="url"
              value={backendInput}
              onChange={(e) => setBackendInput(e.target.value)}
              placeholder="https://node.example.com"
              className="w-full h-10 px-3.5 rounded-xl border border-gray-300 text-[13.5px] outline-none focus:border-[#1A73E8] mb-4"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowServerCfg(false)}
                className="h-9 px-4 rounded-xl text-[13px] font-semibold text-gray-600 hover:bg-gray-100 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={saveBackendUrl}
                className="h-9 px-4 rounded-xl text-[13px] font-semibold bg-[#1A73E8] hover:bg-[#1557B0] text-white cursor-pointer"
              >
                Save &amp; Reload
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
