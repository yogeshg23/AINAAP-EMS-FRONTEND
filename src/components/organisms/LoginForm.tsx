"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/atoms/Button";
import { TextField } from "@/components/molecules/TextField";
import { hrmsApi } from "@/lib/hrms-api";
import { RemoteConfigKey } from "@/lib/types/remote-config";
import { usePublicRemoteConfig } from "@/lib/use-remote-config";

export function LoginForm() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const publicConfig = usePublicRemoteConfig();
  const forgotPasswordEnabled = publicConfig.getBoolean(RemoteConfigKey.FORGOT_PASSWORD_ENABLED, true);
  const maintenanceEnabled = publicConfig.getBoolean(RemoteConfigKey.MAINTENANCE_BANNER_ENABLED, false);
  const maintenanceMessage = publicConfig.getString(RemoteConfigKey.MAINTENANCE_BANNER_MESSAGE, "").trim();
  const login = useMutation({
    mutationFn: () => hrmsApi.login({ email: email.trim(), password }),
    onSuccess: (employee) => {
      queryClient.setQueryData(["session", "me"], employee);
      router.replace("/dashboard");
    },
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    login.mutate();
  }

  return (
    <form className="mt-8 space-y-5" onSubmit={handleSubmit}>
      {maintenanceEnabled && maintenanceMessage && (
        <div
          role="status"
          className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-900"
        >
          {maintenanceMessage}
        </div>
      )}
      <TextField
        label="Work email"
        name="email"
        type="email"
        autoComplete="username"
        placeholder="you@company.com"
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        required
      />
      <div>
        {forgotPasswordEnabled && (
          <div className="mb-1.5 flex items-center justify-end">
            <Link
              href="/forgot-password"
              className="text-xs font-semibold text-emerald-700 transition hover:text-emerald-900"
            >
              Forgot password?
            </Link>
          </div>
        )}
        <TextField
          label="Password"
          name="password"
          type="password"
          autoComplete="current-password"
          placeholder="Enter your password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          required
        />
      </div>
      {login.isError && (
        <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {login.error.message}
        </p>
      )}
      <Button type="submit" className="w-full" disabled={login.isPending}>
        {login.isPending ? "Signing you in…" : "Sign in"}
        {!login.isPending && <span aria-hidden="true">→</span>}
      </Button>
      <p className="text-center text-xs leading-5 text-slate-500">
        Your account is managed by your organization. Contact your people team if you need access.
      </p>
    </form>
  );
}
