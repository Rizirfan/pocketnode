import React, { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  CheckCircle2,
  Download,
  Eye,
  EyeOff,
  FolderLock,
  HelpCircle,
  KeyRound,
  Lock,
  Server,
  Shield,
  ShieldCheck,
  User,
  UserPlus,
  X,
} from "lucide-react";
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

  const tab = !adminMode && location.pathname === "/register" ? "register" : "login";
  const isRegistering = tab === "register" && !adminMode;

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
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

  useEffect(() => {
    setError("");
    setFieldErrors({});
    setShowHelp(false);
  }, [tab, adminMode]);

  const clearFieldError = (field) =>
    setFieldErrors((prev) => (prev[field] ? { ...prev, [field]: "" } : prev));

  const switchPortal = (targetAdmin) => {
    if (targetAdmin === adminMode) return;
    navigate(targetAdmin ? "/admin-login" : "/login");
  };

  const switchUserMode = (nextTab) => {
    navigate(nextTab === "register" ? "/register" : "/login");
  };

  const validate = () => {
    const errors = {};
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
      if (isRegistering) {
        const res = await register(username.trim(), password, confirmPassword);
        showToast(`Account created for ${res.user}`, "success");
        navigate("/vault/home", { replace: true });
      } else {
        const res = await login(username.trim(), password);
        if (adminMode && res.role !== "admin") {
          showToast(`Signed in as ${res.user} (standard user — opened Vault)`, "info");
          navigate("/vault/home", { replace: true });
        } else {
          showToast(`Signed in as ${res.user}`, "success");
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

  const saveBackendUrl = (e) => {
    if (e) e.preventDefault();
    const clean = backendInput.trim().replace(/\/+$/, "");
    if (clean) {
      localStorage.setItem("pn_backend_url", clean);
    } else {
      localStorage.removeItem("pn_backend_url");
    }
    showToast("Server URL updated", "success");
    window.location.reload();
  };

  const heading = adminMode
    ? "Administrator Sign In"
    : isRegistering
    ? "Create User Account"
    : "Welcome Back";
  const subheading = adminMode
    ? "Sign in with your host .env admin or a promoted admin account."
    : isRegistering
    ? "Set up a personal account for your PocketNode vault."
    : "Sign in to access your personal cloud files and media.";

  return (
    <div className="pn-page-in relative min-h-dvh bg-[#F8FAFC] flex flex-col items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-[840px] bg-white rounded-3xl shadow-xl border border-gray-200 overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        {/* Left Role-Aware Brand & Status Panel */}
        <div
          className={`lg:col-span-5 p-6 sm:p-8 flex flex-col justify-between border-b lg:border-b-0 lg:border-r transition-colors ${
            adminMode
              ? "bg-slate-900 border-slate-800 text-white"
              : "bg-[#F0F6FF] border-gray-200 text-[#111827]"
          }`}
        >
          <div>
            <div className="flex items-center justify-between gap-3">
              <div className="inline-flex items-center gap-3">
                <CloudLogo className="w-10 h-8 shrink-0" />
                <span
                  className={`text-[21px] font-bold tracking-tight ${
                    adminMode ? "text-white" : "text-[#111827]"
                  }`}
                >
                  PocketNode
                </span>
              </div>
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold uppercase tracking-wide ${
                  adminMode
                    ? "bg-blue-500/20 text-blue-200 border border-blue-400/30"
                    : "bg-white/90 text-[#1A73E8] border border-blue-200/80"
                }`}
              >
                {adminMode ? <ShieldCheck className="w-3.5 h-3.5" /> : <User className="w-3.5 h-3.5" />}
                <span>{adminMode ? "Admin" : "User"}</span>
              </span>
            </div>

            <div className="mt-6">
              <h2
                className={`text-[19px] font-bold leading-snug ${
                  adminMode ? "text-white" : "text-[#111827]"
                }`}
              >
                {adminMode
                  ? "Server Administration & Access Control"
                  : "Your Private Cloud Vault"}
              </h2>
              <p
                className={`mt-2 text-[13px] leading-relaxed ${
                  adminMode ? "text-slate-300" : "text-gray-600"
                }`}
              >
                {adminMode
                  ? "Manage user accounts, storage roots, tunnel publishing, and security policies."
                  : "Browse folders, stream media, and sync files securely from your own device."}
              </p>
            </div>

            <ul className="mt-5 space-y-2.5 text-[12.5px]">
              {(adminMode
                ? [
                    { icon: KeyRound, text: "Create and manage user & admin roles" },
                    { icon: FolderLock, text: "Inspect server media & host root files" },
                    { icon: Shield, text: "Control registration & cloud permissions" },
                  ]
                : [
                    { icon: FolderLock, text: "Private files, photos & media streaming" },
                    { icon: CheckCircle2, text: "Fast remote access via live HTTPS tunnel" },
                    { icon: Shield, text: "Isolated per-user ownership & session auth" },
                  ]
              ).map(({ icon: Icon, text }) => (
                <li
                  key={text}
                  className={`flex items-center gap-2.5 ${
                    adminMode ? "text-slate-200" : "text-gray-700"
                  }`}
                >
                  <span
                    className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 ${
                      adminMode
                        ? "bg-slate-800 text-blue-300 border border-slate-700"
                        : "bg-white text-[#1A73E8] border border-blue-200/70"
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                  </span>
                  <span>{text}</span>
                </li>
              ))}
            </ul>
          </div>

          <div
            className={`mt-7 pt-4 border-t space-y-3 ${
              adminMode ? "border-slate-800" : "border-blue-200/70"
            }`}
          >
            <div className="flex items-center justify-between text-[12.5px]">
              <span
                className={`inline-flex items-center gap-2 font-medium ${
                  adminMode ? "text-slate-200" : "text-gray-700"
                }`}
              >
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
                className={`inline-flex items-center gap-1 font-medium cursor-pointer hover:underline ${
                  adminMode ? "text-blue-300" : "text-[#1A73E8]"
                }`}
              >
                <Server className="w-3.5 h-3.5" />
                <span>Server</span>
              </button>
            </div>

            {!isStandalone && (
              <button
                type="button"
                onClick={promptInstall}
                className={`w-full h-9 px-3 rounded-xl text-[13px] font-semibold flex items-center justify-center gap-2 cursor-pointer transition-colors ${
                  adminMode
                    ? "bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white"
                    : "bg-white hover:bg-blue-50/70 border border-blue-200/80 text-[#1A73E8]"
                }`}
              >
                <Download className="w-4 h-4" />
                <span>Install Web App</span>
              </button>
            )}
          </div>
        </div>

        {/* Right Portal Switcher & Sign In Form */}
        <div className="lg:col-span-7 p-6 sm:p-9 flex flex-col justify-center">
          {/* User / Admin Portal Switcher */}
          <div
            role="tablist"
            aria-label="Sign in portal"
            className="grid grid-cols-2 gap-1 p-1 rounded-2xl bg-gray-100 border border-gray-200/80 mb-6"
          >
            <button
              type="button"
              role="tab"
              aria-selected={!adminMode}
              onClick={() => switchPortal(false)}
              className={`h-9 rounded-xl text-[13px] font-semibold inline-flex items-center justify-center gap-2 transition-all cursor-pointer ${
                !adminMode
                  ? "pn-seg-active bg-white text-[#111827] shadow-xs"
                  : "text-gray-500 hover:text-gray-800"
              }`}
            >
              <User className="w-4 h-4" />
              <span>User Sign In</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={adminMode}
              onClick={() => switchPortal(true)}
              className={`h-9 rounded-xl text-[13px] font-semibold inline-flex items-center justify-center gap-2 transition-all cursor-pointer ${
                adminMode
                  ? "pn-seg-active bg-white text-[#111827] shadow-xs"
                  : "text-gray-500 hover:text-gray-800"
              }`}
            >
              <Shield className="w-4 h-4" />
              <span>Admin Sign In</span>
            </button>
          </div>

          <div>
            <h1 className="text-[22px] font-bold tracking-tight text-[#111827]">{heading}</h1>
            <p className="mt-1 text-[13.5px] text-gray-500">{subheading}</p>
          </div>

          {!adminMode && allowRegistration && (
            <div className="mt-4 inline-flex items-center gap-2 text-[12.5px]">
              <button
                type="button"
                onClick={() => switchUserMode("login")}
                className={`px-3 py-1.5 rounded-lg font-semibold transition-colors cursor-pointer ${
                  !isRegistering
                    ? "bg-[#E8F0FE] text-[#1A73E8]"
                    : "text-gray-500 hover:bg-gray-100"
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => switchUserMode("register")}
                className={`px-3 py-1.5 rounded-lg font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                  isRegistering
                    ? "bg-[#E8F0FE] text-[#1A73E8]"
                    : "text-gray-500 hover:bg-gray-100"
                }`}
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>Create Account</span>
              </button>
            </div>
          )}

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
              <label
                htmlFor="username"
                className="block text-[12.5px] font-semibold text-gray-700 mb-1.5"
              >
                {adminMode ? "Admin Username" : "Username"}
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
                  placeholder={adminMode ? "admin" : "Enter your username"}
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
              <label
                htmlFor="password"
                className="block text-[12.5px] font-semibold text-gray-700 mb-1.5"
              >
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
                  placeholder={isRegistering ? "At least 8 characters" : "Enter your password"}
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
                <label
                  htmlFor="confirm-password"
                  className="block text-[12.5px] font-semibold text-gray-700 mb-1.5"
                >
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
                    placeholder="Re-enter your password"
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
              className={`w-full h-11 rounded-xl disabled:opacity-60 text-white font-semibold text-[14.5px] shadow-sm transition-colors cursor-pointer inline-flex items-center justify-center gap-2 ${
                adminMode
                  ? "bg-[#0F172A] hover:bg-[#1E293B] border border-slate-700/60"
                  : "bg-[#1A73E8] hover:bg-[#1557B0] shadow-blue-600/20"
              }`}
            >
              {adminMode && <ShieldCheck className="w-4 h-4" />}
              <span>
                {submitting
                  ? isRegistering
                    ? "Creating account..."
                    : "Signing in..."
                  : adminMode
                  ? "Sign In to Admin Console"
                  : isRegistering
                  ? "Create User Account"
                  : "Sign In to Vault"}
              </span>
            </button>
          </form>

          <div className="mt-5 pt-4 border-t border-gray-100 flex flex-wrap items-center justify-between gap-2 text-[12.5px] text-gray-500">
            <span>
              {adminMode
                ? "Admin accounts can provision users in Admin → Users."
                : allowRegistration
                ? isRegistering
                  ? "Already registered? Switch to Sign In above."
                  : "Self-registration is enabled on this node."
                : "Accounts are provisioned by your server admin."}
            </span>

            <button
              type="button"
              onClick={() => setShowHelp((v) => !v)}
              className="inline-flex items-center gap-1 font-medium text-[#1A73E8] hover:underline cursor-pointer"
            >
              <HelpCircle className="w-3.5 h-3.5" />
              <span>Forgot password?</span>
            </button>
          </div>

          {showHelp && (
            <div className="mt-3 text-[12px] text-gray-600 bg-blue-50/70 border border-blue-200/70 rounded-xl p-3 space-y-1.5">
              <p>
                Primary host admin credentials live in <code className="font-mono">.env</code>{" "}
                (<code className="font-mono">MEDIA_USER</code> /{" "}
                <code className="font-mono">MEDIA_PASS</code>).
              </p>
              <p>
                To create a new user or admin from the server terminal, run:{" "}
                <code className="font-mono">
                  python server/create_user.py -u &lt;username&gt; --role user
                </code>
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Server URL Modal */}
      {showServerCfg && (
        <div
          onClick={() => setShowServerCfg(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-gray-900/40 p-4"
        >
          <form
            onSubmit={saveBackendUrl}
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
                type="submit"
                className="h-9 px-4 rounded-xl text-[13px] font-semibold bg-[#1A73E8] hover:bg-[#1557B0] text-white cursor-pointer"
              >
                Save &amp; Reload
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
