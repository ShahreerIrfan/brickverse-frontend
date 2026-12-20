"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { validateRoleInvite, acceptRoleInvite } from "@/lib/api";

function AcceptInviteContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token") || "";

  const [checking, setChecking] = useState(true);
  const [inviteInfo, setInviteInfo] = useState<{
    email: string;
    custom_role_name?: string | null;
    permissions_count: number;
  } | null>(null);
  const [errorMsg, setErrorMsg] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!token) {
      setErrorMsg("Missing invite token.");
      setChecking(false);
      return;
    }
    validateRoleInvite(token).then((res) => {
      if (res.success && res.data?.valid) {
        setInviteInfo(res.data);
      } else {
        setErrorMsg(res.error || "This invite link is invalid or has expired.");
      }
      setChecking(false);
    });
  }, [token]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg("");

    const res = await acceptRoleInvite({
      token,
      first_name: firstName.trim(),
      last_name: lastName.trim(),
      password,
    });
    setSubmitting(false);

    if (res.success && res.user) {
      const userObj = { ...res.user, token: res.token || res.user.token };
      localStorage.setItem("brickverse_auth_user", JSON.stringify(userObj));
      window.location.href = "/admin";
    } else {
      setErrorMsg(res.error || "Failed to accept invite.");
    }
  };

  return (
    <div className="min-h-screen bg-[#FFF6EE] flex items-center justify-center p-4">
      <div className="w-full max-w-[420px] bg-white rounded-[28px] shadow-2xl border border-[#EAE3F7] p-7 space-y-5">
        <div className="flex justify-center">
          <Link href="/">
            <Image src="/logo.png" alt="Kawaii Subete" width={130} height={42} className="h-10 w-auto object-contain" />
          </Link>
        </div>

        {checking ? (
          <p className="text-xs text-center text-[#736E9B] py-6">Verifying invite link...</p>
        ) : !inviteInfo ? (
          <div className="text-center space-y-3 py-4">
            <p className="text-sm font-bold text-red-600">{errorMsg}</p>
            <Link href="/login" className="inline-block text-xs font-bold text-[#FF4D6D] hover:underline">
              Go to Login
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div className="text-center">
              <h1 className="font-extrabold text-lg text-[#171136]">Accept Team Invite</h1>
              <p className="text-xs text-[#736E9B] mt-1">
                Joining as <strong className="text-[#171136]">{inviteInfo.email}</strong>
                {inviteInfo.custom_role_name ? ` (${inviteInfo.custom_role_name})` : ""}
              </p>
            </div>

            {errorMsg && (
              <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl font-medium">
                {errorMsg}
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="text"
                required
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                placeholder="First Name *"
                className="h-11 px-3.5 rounded-2xl bg-[#F8F6FD] border border-[#EAE3F7] text-sm outline-none focus:border-[#FF4D6D]"
              />
              <input
                type="text"
                required
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                placeholder="Last Name *"
                className="h-11 px-3.5 rounded-2xl bg-[#F8F6FD] border border-[#EAE3F7] text-sm outline-none focus:border-[#FF4D6D]"
              />
            </div>

            <input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Set password (min 8 chars) *"
              className="w-full h-11 px-3.5 rounded-2xl bg-[#F8F6FD] border border-[#EAE3F7] text-sm outline-none focus:border-[#FF4D6D]"
            />

            <button
              type="submit"
              disabled={submitting}
              className="w-full h-11 bg-[#FF4D6D] hover:bg-[#ff3358] text-white font-bold text-sm rounded-2xl shadow-md cursor-pointer disabled:opacity-60"
            >
              {submitting ? "Activating..." : "Accept & Open Dashboard"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

export default function InvitePage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#FFF6EE]" />}>
      <AcceptInviteContent />
    </Suspense>
  );
}
