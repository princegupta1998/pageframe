import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-xl px-5 py-24 text-center">
      <h1 className="text-3xl font-bold">Page not found</h1>
      <p className="mt-2 text-muted">That page doesn&apos;t exist, or it has moved.</p>
      <Link href="/" className="mt-6 inline-block rounded-lg bg-accent px-4 py-2 font-semibold text-on-accent hover:brightness-110">Go to the screenshot tool</Link>
    </main>
  );
}
