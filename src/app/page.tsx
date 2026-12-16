"use client";

import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { LoginScreen } from "@/components/templates/LoginScreen";
import { ApiError, hrmsApi } from "@/lib/hrms-api";

export default function HomePage() {
  const router = useRouter();
  const session = useQuery({
    queryKey: ["session", "me"],
    queryFn: hrmsApi.me,
    retry: (_count, error) => !(error instanceof ApiError && error.status === 401),
  });

  useEffect(() => {
    if (session.data) router.replace("/dashboard");
  }, [router, session.data]);

  if (session.isLoading || session.data) {
    return <main className="grid min-h-screen place-items-center bg-[#f5f8f6]"><div className="flex items-center gap-3 text-sm text-slate-500"><span className="size-5 animate-spin rounded-full border-2 border-emerald-700/20 border-t-emerald-700" />Checking your session…</div></main>;
  }

  return <LoginScreen />;
}
