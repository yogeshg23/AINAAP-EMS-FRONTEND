import { Brand } from "@/components/atoms/Brand";
import { InviteSignupForm } from "@/components/organisms/employee-invite/InviteSignupForm";
import { Suspense } from "react";

type InvitePageProps = PageProps<"/invite/[token]">;

export default function InvitePage({ params }: InvitePageProps) {
  return (
    <Suspense fallback={<main className="grid min-h-screen place-items-center bg-[#f5f8f6] text-sm text-slate-500">Loading invitation…</main>}>
      <InvitePageContent params={params} />
    </Suspense>
  );
}

async function InvitePageContent({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return (
    <main className="grid min-h-screen place-items-center bg-[#f5f8f6] px-5 py-12">
      <section className="w-full max-w-lg rounded-3xl border border-slate-200/80 bg-white p-7 shadow-xl shadow-slate-900/5 sm:p-10">
        <Brand />
        <span className="mt-10 inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-semibold tracking-wide text-emerald-800"><span className="size-1.5 rounded-full bg-emerald-500" />EMPLOYEE INVITATION</span>
        <h1 className="mt-5 text-3xl font-semibold tracking-tight text-slate-950">You’re invited<span className="text-emerald-600">.</span></h1>
        <p className="mt-2 text-sm leading-6 text-slate-500">Finish setting up your employee account. Your email is already attached to this invitation.</p>
        <InviteSignupForm token={token} />
        <p className="mt-6 text-center text-xs text-slate-400">Invitations are one-use and expire after seven days.</p>
      </section>
    </main>
  );
}
