import type { Metadata } from "next";
import Link from "next/link";
import { PageShell } from "@/components/page-shell";
import { SITE } from "@/lib/site";

export const metadata: Metadata = {
  title: "About", description: `What ${SITE.name} is, who makes it, and how it handles your data.`, alternates: { canonical: "/about" },
};

export default function About() {
  return (
    <PageShell title={`About ${SITE.name}`}>
      <p>{SITE.name} is a free tool for taking full-page screenshots of websites on desktop, tablet and phone. It started as an internal tool for checking a large portfolio of client websites before launch, where one person had to review hundreds of pages on several devices.</p>
      <p>Most screenshot tools capture a page the moment it loads, which is why their images often have missing pictures, empty sections or a cookie banner in the middle. {SITE.name} behaves like a real visitor instead: it scrolls through the page, waits for images and animations, hides banners and popups, and adapts to sites built in unusual ways. The goal is simple: a screenshot that looks exactly like what visitors see.</p>
      <h2>How it works</h2>
      <p>When you start a capture, a browser on our server opens each page, prepares it, and photographs it one screen at a time. The finished image is sent straight to your browser. Your ZIP file is built on your own device. We don't keep copies of screenshots or the pages you capture.</p>
      <h2>Who makes it</h2>
      <p>{SITE.name} is built and run by {SITE.owner}, a web developer. It's free to use and supported by advertising.</p>
      <h2>Get in touch</h2>
      <p>Found a site that doesn't capture correctly, or have an idea? <Link href="/contact">Contact us</Link>; feedback about difficult websites is especially welcome.</p>
    </PageShell>
  );
}
