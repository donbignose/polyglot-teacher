import { OnboardingWizard } from "./wizard";

export default function OnboardingPage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-6xl items-center px-5 py-12 lg:px-10">
      <section className="grid w-full gap-10 lg:grid-cols-[0.85fr_1.15fr] lg:items-center">
        <div>
          <p className="mb-5 text-sm font-semibold uppercase tracking-[0.24em] text-[var(--moss)]">Polyglot Teacher</p>
          <h1 className="font-display max-w-xl text-5xl leading-[0.95] tracking-[-0.04em] sm:text-7xl">
            Every language you speak changes the road ahead.
          </h1>
          <p className="mt-7 max-w-lg text-lg leading-8 text-[#49625b]">
            Tell your Guide what is already in your repertoire. We’ll sketch a provisional world, then learn which paths truly work for you.
          </p>
        </div>
        <OnboardingWizard />
      </section>
    </main>
  );
}
