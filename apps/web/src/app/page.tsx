import React from 'react';
import Link from 'next/link';
import { Boxes, Gauge, ShieldAlert, Shuffle } from 'lucide-react';
import { Appear, SectionHeading, SkyLabel, Words } from '@/components/landing/Appear';
import { CheckCards } from '@/components/landing/CheckCards';
import { LandingNav, StartLink } from '@/components/landing/LandingActions';
import { LandingExample } from '@/components/landing/LandingExample';
import { LandingHero } from '@/components/landing/LandingHero';
import { ProblemsCard, ScoreCard } from '@/components/landing/SampleCards';
import { listChecks } from '@/lib/finding-text';
import { largeButton, secondaryButton } from '@/lib/ui';

const TROUBLE = [
  { icon: ShieldAlert, title: 'Security holes', text: 'Queries open to injection, secrets saved in the code and packages with known problems.' },
  { icon: Boxes, title: 'Risky containers', text: 'Docker images with no fixed version, containers running as root and pods that reach their host.' },
  { icon: Gauge, title: 'Slow spots', text: 'Database queries inside loops, whole tables loaded at once and fields with no index.' },
  { icon: Shuffle, title: 'Tangled code', text: 'Files that import each other in a circle, copied blocks and code that can never run.' },
];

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

const EXPORTS = ['HTML', 'Print', 'CSV', 'JSON'];
const at = (i: number) => ({ '--i': i }) as React.CSSProperties;
const FEATURE = 'appear-item flex flex-col p-6 sm:p-8 rounded-[1.75rem] bg-surface overflow-hidden';

function Feature({ i, tag, title, text, children }: { i: number; tag: string; title: string; text: string; children: React.ReactNode }) {
  return (
    <li className={FEATURE} style={at(i)}>
      <span className="self-start px-3 py-1 rounded-full bg-background text-sm font-semibold text-brand">{tag}</span>
      <h3 className="mt-4 font-display text-4xl leading-none">{title}</h3>
      <p className="mt-3 text-base text-muted-foreground">{text}</p>
      <div className="flex-1 min-h-56 mt-7 -mb-6 sm:-mb-8 px-5 sm:px-6 pt-6 rounded-t-3xl bg-background shadow-[0_10px_50px_-15px_rgb(10_40_90/0.25)]">{children}</div>
    </li>
  );
}

export default function LandingPage() {
  const areas = listChecks();
  const total = areas.reduce((n, area) => n + area.checks.length, 0);
  // Two from every area, so that the row shows the whole range
  const shown = [0, 1].flatMap((n) => areas.map((area) => ({ ...area.checks[n], area: area.title })));

  return (
    <div data-landing className="bg-background text-foreground">
      <LandingNav />
      <LandingHero />

      <section className="px-4 py-24 sm:py-36">
        <Appear className="max-w-5xl mx-auto text-center">
          <SkyLabel>Why use it</SkyLabel>
          <h2 className="mt-7 font-display text-[clamp(2.5rem,6vw,5rem)] leading-[1.04] text-balance">
            <Words text="Nobody wants a report with 300 warnings. You want the *few* that matter, in *plain* words, before your users find them." />
          </h2>
          <dl className="mt-16 sm:mt-24 grid sm:grid-cols-3 gap-10">
            {[
              [total, 'kinds of problem it looks for'],
              [8, 'programming languages, two of them in depth'],
              ['50 MB', 'is the largest project it takes'],
            ].map(([value, label], i) => (
              <div key={label} className="appear-item flex flex-col-reverse justify-end gap-2" style={at(i * 2 + 6)}>
                <dt className="text-base text-muted-foreground">{label}</dt>
                <dd className="font-display text-7xl leading-none">{value}</dd>
              </div>
            ))}
          </dl>
        </Appear>
      </section>

      <section className="m-3 py-20 sm:py-28 rounded-[2rem] sky-photo">
        <SectionHeading onSky label="What it finds" text="Four kinds of trouble, *one* list">
          One scan looks at your code, your packages and your setup files together.
        </SectionHeading>
        <Appear className="mt-14 max-w-7xl mx-auto px-3 sm:px-8">
          <ul className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {TROUBLE.map(({ icon: Icon, title, text }, i) => (
              <li key={title} className="appear-item p-7 rounded-[1.75rem] bg-background transition-transform hover:-translate-y-2" style={at(i)}>
                <span className="w-14 h-14 flex items-center justify-center rounded-full bg-surface text-brand">
                  <Icon aria-hidden className="w-6 h-6" />
                </span>
                <h3 className="mt-14 font-display text-3xl leading-none">{title}</h3>
                <p className="mt-3 text-base text-muted-foreground">{text}</p>
              </li>
            ))}
          </ul>
        </Appear>
      </section>

      <section className="py-24 sm:py-36">
        <SectionHeading label="How it helps" text="Less reading, more *fixing*" />
        <Appear className="mt-14 max-w-6xl mx-auto px-3 sm:px-8">
          <ul className="grid md:grid-cols-2 gap-4">
            <Feature i={0} tag="Order" title="Worst first" text="What could hurt you is at the top. The rest can wait.">
              <ul className="space-y-3 text-base font-medium">
                {[
                  ['bg-[#e5342b]', 'Open to SQL injection'],
                  ['bg-[#e5342b]', 'Open to command injection'],
                  ['bg-[#ff9330]', 'Query inside a loop'],
                  ['bg-[#f5c518]', 'No fixed image version'],
                ].map(([colour, name], i) => (
                  <li key={name} className="appear-item flex items-center gap-3" style={at(i + 4)}>
                    <span aria-hidden className={`w-2.5 h-7 rounded-full ${colour}`} />
                    {name}
                  </li>
                ))}
              </ul>
            </Feature>
            <Feature i={1} tag="Advice" title="Says how to fix it" text="Every problem comes with why it matters and what to do.">
              <pre className="space-y-3 text-sm leading-relaxed whitespace-pre-wrap break-words">
                <code className="appear-item block p-3.5 rounded-2xl bg-rose-50 text-rose-900 dark:bg-rose-950 dark:text-rose-100" style={at(5)}>
                  {`"... WHERE id = '" + id + "'"`}
                </code>
                <code className="appear-item block p-3.5 rounded-2xl bg-emerald-50 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-100" style={at(9)}>
                  {'"... WHERE id = $1", [id]'}
                </code>
              </pre>
            </Feature>
            <Feature i={2} tag="Progress" title="Shows if it’s getting better" text="Scan again after a change and compare it with last time.">
              <div aria-hidden className="h-48 flex items-end gap-2.5 sm:gap-4">
                {[38, 46, 44, 61, 69, 88].map((height, i, all) => (
                  <span key={height} className="flex-1 h-full flex items-end rounded-t-2xl bg-[#e8effb] dark:bg-secondary">
                    <span className={`appear-item w-full rounded-t-2xl ${i === all.length - 1 ? 'bg-brand' : 'bg-[#9dbcf7] dark:bg-[#3f6199]'}`} style={{ ...at(i + 5), height: `${height}%` }} />
                  </span>
                ))}
              </div>
            </Feature>
            <Feature i={3} tag="Sharing" title="Leaves with you" text="Download the report to send, print or load into another tool.">
              <ul className="grid grid-cols-2 gap-3">
                {EXPORTS.map((name, i) => (
                  <li key={name} className="appear-item py-5 text-center font-display text-3xl leading-none rounded-2xl bg-surface" style={at(i + 5)}>
                    {name}
                  </li>
                ))}
              </ul>
            </Feature>
          </ul>
        </Appear>
      </section>

      <LandingExample />

      <section className="py-24 sm:py-36">
        <SectionHeading label="The checks" text={`${total} things it *looks* for`} />
        <div className="mt-14">
          <CheckCards checks={shown} />
        </div>
        <p className="mt-10 text-center">
          <Link href="/rules" className={secondaryButton}>
            See all {total}
          </Link>
        </p>
      </section>

      <section id="questions" className="pb-24 sm:pb-36 scroll-mt-24">
        <SectionHeading label="Questions" text="Good to *know* first" />
        <Appear className="mt-14 max-w-6xl mx-auto px-3 sm:px-8">
          <dl className="grid md:grid-cols-3 gap-4">
            {ANSWERS.map(({ question, answer }, i) => (
              <div key={question} className="appear-item p-7 sm:p-8 rounded-[1.75rem] bg-surface" style={at(i)}>
                <dt className="font-display text-3xl leading-none">{question}</dt>
                <dd className="mt-4 text-base text-muted-foreground">{answer}</dd>
              </div>
            ))}
          </dl>
        </Appear>
      </section>

      <section className="relative m-3 pt-36 pb-96 rounded-[2rem] sky overflow-hidden">
        <img
          src="/sky/clouds.webp"
          alt=""
          loading="lazy"
          className="absolute bottom-0 -left-[7%] w-[114%] h-[21rem] max-w-none object-cover object-top animate-drift night-cloud"
        />
        <Appear className="max-lg:hidden">
          <div aria-hidden className="appear-item absolute top-20 right-[4%]" style={at(4)}>
            <ProblemsCard className="w-72 rotate-[11deg]" />
          </div>
          <div aria-hidden className="appear-item absolute bottom-24 left-[4%]" style={at(7)}>
            <ScoreCard className="w-80 -rotate-[9deg]" />
          </div>
        </Appear>
        <div className="relative">
          <SectionHeading onSky label="Your turn" text="What’s hiding in *yours?*">
            Paste a GitHub link and find out.
          </SectionHeading>
          <p className="mt-9 text-center">
            <StartLink onSky className={largeButton} />
          </p>
        </div>
      </section>

      <footer className="pt-16 overflow-hidden">
        <nav aria-label="Footer" className="max-w-6xl mx-auto px-4 sm:px-8 flex flex-wrap justify-center gap-x-8 text-base text-muted-foreground">
          {[
            ['Example report', '#example'],
            ['What it checks', '/rules'],
            ['Questions', '#questions'],
            ['Sign in', '/login'],
          ].map(([label, href]) => (
            <Link key={label} href={href} className="min-h-11 flex items-center hover:text-foreground transition-colors">
              {label}
            </Link>
          ))}
        </nav>
        <Appear>
          <p aria-hidden className="-mb-[3vw] text-center font-display italic text-[21vw] leading-[1.05] whitespace-nowrap">
            <Words text="System Audit" />
          </p>
        </Appear>
      </footer>
    </div>
  );
}
