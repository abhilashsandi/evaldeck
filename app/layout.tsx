import type { Metadata } from 'next';
import Link from 'next/link';
import { ViewTransition } from 'react';
import './globals.css';

export const metadata: Metadata = {
  title: 'EvalDeck',
  description: 'Eval suites for a RAG pipeline with an LLM judge and regression diffs',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-dvh">
        <header className="border-b border-line">
          <nav className="mx-auto flex max-w-6xl items-center gap-6 px-4 py-3 text-sm" aria-label="Main">
            <Link href="/" className="font-semibold">EvalDeck</Link>
            <span className="text-muted">Handbook QA suite</span>
          </nav>
        </header>
        <main className="mx-auto max-w-6xl px-4 py-6">
          <ViewTransition>{children}</ViewTransition>
        </main>
      </body>
    </html>
  );
}
