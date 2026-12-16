import { Suspense } from "react";
import { Brand } from "@/components/atoms/Brand";
import { ResetPasswordForm } from "@/components/organisms/auth/ResetPasswordForm";

type ResetPasswordPageProps = {
  params: Promise<{ token: string }>;
};

export default function ResetPasswordPage({ params }: ResetPasswordPageProps) {
  return (
    <Suspense
      fallback={
        <main className="grid min-h-screen place-items-center bg-[#f5f8f6] text-sm text-slate-500">
          Loading reset page…
        </main>
      }
    >
      <ResetPasswordContent params={params} />
    </Suspense>
  );
}

async function ResetPasswordContent({ params }: ResetPasswordPageProps) {
  const { token } = await params;
  return (
    <main className="grid min-h-screen place-items-center bg-[#f5f8f6] px-5 py-12">
      <section className="w-full max-w-lg rounded-3xl border border-slate-200/80 bg-white p-7 shadow-xl shadow-slate-900/5 sm:p-10">
        <Brand />
        <span className="mt-10 inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-semibold tracking-wide text-emerald-800">
          <span className="size-1.5 rounded-full bg-emerald-500" />
          PASSWORD RESET
        </span>
        <h1 className="mt-5 text-3xl font-semibold tracking-tight text-slate-950">
          Set a new password<span className="text-emerald-600">.</span>
        </h1>
        <p className="mt-2 text-sm leading-6 text-slate-500">
          Choose a strong new password of at least 10 characters for your account.
        </p>
        <ResetPasswordForm token={token} />
      </section>
    </main>
  );
}
