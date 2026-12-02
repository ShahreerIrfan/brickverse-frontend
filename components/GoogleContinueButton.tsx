"use client";

import React from "react";

interface GoogleContinueButtonProps {
  onClick: () => void;
  loading?: boolean;
  disabled?: boolean;
  label?: string;
}

export default function GoogleContinueButton({
  onClick,
  loading = false,
  disabled = false,
  label = "Continue with Google",
}: GoogleContinueButtonProps) {
  return (
    <div className="w-full">
      <div className="relative flex items-center justify-center my-4">
        <div className="border-t border-[#EAE3F7] w-full" />
        <span className="bg-white px-3 text-[11px] font-bold uppercase tracking-wider text-[#736E9B] shrink-0">
          or
        </span>
        <div className="border-t border-[#EAE3F7] w-full" />
      </div>

      <button
        type="button"
        onClick={onClick}
        disabled={disabled || loading}
        className="w-full h-12 bg-white hover:bg-[#F8F6FD] active:scale-[0.99] disabled:opacity-65 transition-all border border-[#EAE3F7] hover:border-[#D6CBF0] text-[#171136] font-bold text-[14.5px] rounded-2xl shadow-xs flex items-center justify-center gap-3 cursor-pointer"
      >
        {loading ? (
          <span className="w-4 h-4 border-2 border-[#736E9B]/30 border-t-[#171136] rounded-full animate-spin" />
        ) : (
          <svg
            className="w-5 h-5 shrink-0"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <path
              fill="#4285F4"
              d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
            />
            <path
              fill="#34A853"
              d="M12 24c3.3 0 6.08-1.09 8.105-2.96l-3.88-3.05c-1.09.74-2.49 1.18-4.225 1.18-3.24 0-5.99-2.19-6.975-5.13H1.015v3.14C3.035 21.19 7.215 24 12 24Z"
            />
            <path
              fill="#FBBC05"
              d="M5.025 14.04A7.18 7.18 0 0 1 4.65 12c0-.71.13-1.4.375-2.04V6.82H1.015A11.98 11.98 0 0 0 0 12c0 1.94.465 3.77 1.015 5.18l4.01-3.14Z"
            />
            <path
              fill="#EA4335"
              d="M12 4.83c1.8 0 3.41.62 4.68 1.83l3.51-3.51C18.075 1.19 15.295 0 12 0 7.215 0 3.035 2.81 1.015 6.82l4.01 3.14C6.01 7.02 8.76 4.83 12 4.83Z"
            />
          </svg>
        )}
        <span>{loading ? "Connecting to Google..." : label}</span>
      </button>
    </div>
  );
}
