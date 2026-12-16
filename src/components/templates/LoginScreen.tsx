import { Brand } from "@/components/atoms/Brand";
import { LoginForm } from "@/components/organisms/LoginForm";

export function LoginScreen() {
  return (
    <main className="grid min-h-screen bg-white lg:grid-cols-[1.05fr_0.95fr]">
      <section className="relative hidden overflow-hidden bg-[#102c28] px-12 py-10 text-white lg:flex lg:flex-col xl:px-20">
        <div className="absolute -right-36 -top-32 size-[34rem] rounded-full border border-white/10" />
        <div className="absolute -right-16 -top-12 size-[25rem] rounded-full border border-white/10" />
        <Brand inverse />
        <div className="relative z-10 my-auto max-w-xl py-20">
          <span className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium tracking-wide text-emerald-100">
            <span className="size-1.5 rounded-full bg-emerald-400" /> PEOPLE, THOUGHTFULLY
          </span>
          <h1 className="text-5xl font-medium leading-[1.12] tracking-tight xl:text-6xl">
            Good work starts<br />with <span className="font-serif italic text-emerald-300">good people.</span>
          </h1>
          <p className="mt-6 max-w-md text-base leading-7 text-slate-300">
            One considered space for your people, your everyday, and everything you’re building together.
          </p>
          <div className="mt-14 flex items-center gap-4 rounded-2xl border border-white/10 bg-white/[0.06] p-4 backdrop-blur">
            <div className="flex -space-x-2" aria-hidden="true">
              {[["M", "bg-amber-200 text-amber-900"], ["S", "bg-sky-200 text-sky-900"], ["N", "bg-rose-200 text-rose-900"]].map(([initial, color]) => (
                <span key={initial} className={`grid size-10 place-items-center rounded-full border-2 border-[#173a34] text-xs font-semibold ${color}`}>{initial}</span>
              ))}
            </div>
            <div><p className="text-sm font-medium">Growing, together</p><p className="mt-0.5 text-xs text-slate-400">A better day at work starts here.</p></div>
            <span className="ml-auto text-emerald-300" aria-hidden="true">✳</span>
          </div>
        </div>
        <footer className="flex justify-between text-xs text-slate-400"><span>Made for teams that care.</span><span>01 — 04</span></footer>
      </section>

      <section className="flex min-h-screen items-center justify-center px-6 py-12 sm:px-10">
        <div className="w-full max-w-[410px]">
          <div className="mb-14 lg:hidden"><Brand /></div>
          <div className="mb-8">
            <span className="text-xs font-semibold tracking-[0.18em] text-emerald-700">YOUR PEOPLE SPACE</span>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight text-slate-950">Welcome back<span className="text-emerald-600">.</span></h2>
            <p className="mt-2 text-sm leading-6 text-slate-500">Sign in to pick up right where your team left off.</p>
          </div>
          <LoginForm />
          <footer className="mt-12 flex items-center justify-between border-t border-slate-100 pt-5 text-xs text-slate-400">
            <span>© 2026 Ainaap</span>
            <a className="transition hover:text-emerald-700" href="mailto:support@ainaap.com">Need help?</a>
          </footer>
        </div>
      </section>
    </main>
  );
}
