import React from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";

/**
 * Back arrow shown on every page.
 *
 * Click behaviour, in order:
 *  1. `to` prop given        -> navigate there.
 *  2. In-app history exists   -> navigate(-1) (browser back, same thing).
 *  3. Deep-link / first entry -> `fallback` (the section's home page).
 *
 * Disabled (still rendered, dimmed) on the fallback page itself when there
 * is no in-app history to go back to, so direct visits don't dead-end.
 */
export function BackButton({ fallback = "/vault/home", to = null, label = "Back", className = "" }) {
  const navigate = useNavigate();
  const location = useLocation();

  // React Router records an index in the history state for entries pushed
  // inside the app; idx === 0 (or missing) means this was a direct entry.
  const historyIdx = typeof window !== "undefined" ? window.history.state?.idx : undefined;
  const hasInAppHistory = typeof historyIdx === "number" && historyIdx > 0;
  const atFallback = !to && fallback && location.pathname === fallback;
  const disabled = !to && !hasInAppHistory && atFallback;

  const handleClick = () => {
    if (to) {
      navigate(to);
    } else if (hasInAppHistory) {
      navigate(-1);
    } else if (fallback && !atFallback) {
      navigate(fallback);
    }
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className={`inline-flex items-center justify-center w-10 h-10 rounded-full shrink-0 transition-colors ${
        disabled
          ? "text-gray-300 cursor-not-allowed [&_*]:text-gray-300"
          : "text-gray-700 hover:bg-gray-200/60 hover:text-gray-900 cursor-pointer"
      } ${className}`}
    >
      <ArrowLeft className="w-5 h-5" />
    </button>
  );
}
