import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-xl px-5 py-28 text-center">
      <p className="text-[5rem] font-extrabold leading-none tracking-[-0.05em] text-accent">404</p>
      <h1 className="mt-4 text-[2rem] font-extrabold tracking-[-0.025em]">Page not found</h1>
      <p className="mt-2 text-muted">That page doesn&apos;t exist, or it has moved.</p>
      <Link href="/" className="pf-btn mt-7 px-5 py-2.5">Go to the screenshot tool</Link>
    </main>
  );
}
