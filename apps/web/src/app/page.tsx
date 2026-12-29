import React from 'react';
import Link from 'next/link';
import { LandingNavActions, LandingStartLink } from '@/components/landing/LandingActions';
import { LandingExample } from '@/components/landing/LandingExample';
import { Brand } from '@/components/layout/Brand';
import { ThemeToggle } from '@/components/layout/ThemeToggle';
import { listChecks } from '@/lib/finding-text';

const ANSWERS = [
  {
    question: 'What can I scan?',
    answer:
      'A public GitHub repository or a .zip up to 50 MB. JavaScript and TypeScript get the most checks. Python, Java, PHP, C#, Go and Ruby get some.',
  },
  {
    question: 'Do you keep my code?',
    answer:
      'Not the files themselves. They are read during the scan and then dropped. Your report keeps file names and the lines it quotes, until you delete the project.',
  },
  {
    question: 'Can I trust the result?',
    answer:
      'Treat it as a second pair of eyes. It looks for known patterns, so it can miss problems and sometimes flags code that is fine. Keep testing and reviewing.',
  },
];

export default function LandingPage() {
  return (
    <>
      <div className="bg-primary text-primary-foreground pb-56 sm:pb-64">
        <header className="max-w-6xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between gap-4 [&_a_span>span]:bg-white [&_a_span>span]:text-[#2447f0]">
          <Link href="/" className="focus-visible:outline-white">
            <Brand />
          </Link>
          <div className="flex items-center gap-1">
            <ThemeToggle className="text-white hover:bg-white/15 focus-visible:outline-white" />
            <LandingNavActions />
          </div>
        </header>
        <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-14 sm:pt-24">
          <h1 className="max-w-4xl text-5xl sm:text-7xl lg:text-8xl font-bold tracking-tighter leading-[0.98] text-balance">
            Know what to fix before you ship.
          </h1>
          <p className="mt-6 sm:mt-8 max-w-2xl text-lg sm:text-xl">
            Give it a GitHub link or a .zip. You get a short list of security problems, risky packages and messy code, with the most
            serious first and how to fix each one.
          </p>
          <div className="mt-8 sm:mt-10">
            <LandingStartLink />
          </div>
        </div>
      </div>

      <div className="w-full max-w-5xl mx-auto px-4 sm:px-6 -mt-40 sm:-mt-44">
        <LandingExample />
      </div>

      <section className="w-full max-w-6xl mx-auto px-4 sm:px-6 pt-24 sm:pt-36">
        <h2 className="mb-10 text-3xl sm:text-5xl font-bold tracking-tight text-foreground">What it looks for</h2>
        <dl className="border-t border-border divide-y divide-border">
          {listChecks().map((area) => (
            <div key={area.title} className="py-6 grid md:grid-cols-[1fr_2fr] gap-x-10 gap-y-2">
              <dt className="text-xl font-bold text-foreground">{area.title}</dt>
              <dd className="text-lg text-muted-foreground">
                {area.checks.slice(0, 3).map((c) => c.title).join('. ')}.
              </dd>
            </div>
          ))}
        </dl>
        <Link href="/rules" className="mt-6 inline-flex items-center min-h-11 text-lg font-semibold text-foreground underline underline-offset-4">
          See every check
        </Link>
      </section>

      <section className="w-full max-w-6xl mx-auto px-4 sm:px-6 py-24 sm:py-36 grid md:grid-cols-3 gap-10 md:gap-14">
        {ANSWERS.map(({ question, answer }) => (
          <div key={question}>
            <h2 className="mb-3 text-2xl font-bold tracking-tight text-foreground">{question}</h2>
            <p className="text-lg text-muted-foreground">{answer}</p>
          </div>
        ))}
      </section>

      <footer className="bg-primary text-primary-foreground">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-14 sm:py-20 flex flex-wrap items-center justify-between gap-8">
          <p className="text-3xl sm:text-5xl font-bold tracking-tight">Try it on your project.</p>
          <LandingStartLink />
        </div>
      </footer>
    </>
  );
}
