import React from 'react';
import Link from 'next/link';
import { CheckWall } from '@/components/landing/CheckWall';
import { LandingStartLink } from '@/components/landing/LandingActions';
import { LandingExample } from '@/components/landing/LandingExample';
import { LandingHero } from '@/components/landing/LandingHero';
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

const BANDS = ['bg-[#3b2280] h-3', 'bg-[#8b1f6e] h-5', 'bg-[#d62a4f] h-8', 'bg-[#ff5a26] h-12', 'bg-[#ff9a1f] h-16'];

export default function LandingPage() {
  const checks = listChecks().flatMap((area) => area.checks.map((c) => c.title));
  const titles = [...new Set(checks)];

  return (
    // The heat picture needs the dark, so this page looks the same in both themes
    <div className="dark bg-background text-foreground [color-scheme:dark]">
      <LandingHero />

      <section className="px-4 sm:px-10 py-20 sm:py-32">
        <div className="max-w-6xl mx-auto grid lg:grid-cols-[minmax(0,2fr)_minmax(0,5fr)] gap-10 lg:gap-16">
          <div className="lg:sticky lg:top-16 self-start">
            <h2 className="font-display text-4xl sm:text-5xl leading-[0.95] text-balance">Then you get a short list.</h2>
            <p className="mt-5 text-lg text-muted-foreground">
              This is an example report for a small shop. Open a problem, then mark it as fixed.
            </p>
          </div>
          <LandingExample />
        </div>
      </section>

      <section className="py-20 sm:py-32">
        <h2 className="mb-10 sm:mb-14 px-4 sm:px-10 text-xl sm:text-2xl font-semibold">{checks.length} kinds of problem it looks for</h2>
        <CheckWall titles={titles} />
        <Link
          href="/rules"
          className="mt-10 mx-4 sm:mx-10 inline-flex items-center min-h-11 text-lg font-semibold underline underline-offset-8 decoration-[#ffd447] decoration-2"
        >
          See why each one matters
        </Link>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-10 py-20 sm:py-32">
        {ANSWERS.map(({ question, answer }) => (
          <div key={question} className="py-8 sm:py-10 border-t border-border grid md:grid-cols-2 gap-x-12 gap-y-3">
            <h2 className="font-display text-3xl sm:text-4xl leading-none">{question}</h2>
            <p className="text-lg text-muted-foreground">{answer}</p>
          </div>
        ))}
      </section>

      <footer>
        {BANDS.map((band) => (
          <div key={band} className={band} />
        ))}
        <div className="bg-[#ffd447] text-[#160b22] px-4 sm:px-10 py-16 sm:py-24 flex flex-wrap items-end justify-between gap-10">
          <p className="font-display text-[clamp(3rem,10vw,10rem)] leading-[0.86]">
            How hot
            <br />
            is yours?
          </p>
          <LandingStartLink onHot />
        </div>
      </footer>
    </div>
  );
}
