'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { axisTicks, buildTrend, ScanPoint, TrendPoint } from '@/lib/dashboard-stats';
import { field, panel } from '@/lib/ui';
import { cn } from '@/lib/utils';

const HEIGHT = 230;
const TOP = 14;
const LEFT = 38;
const RIGHT = 14;
const RANGES = [10, 30, 100];

const when = (at: string) => new Date(at).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
const shortDate = (at: string) => new Date(at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

export function TrendCharts({ scans }: { scans: ScanPoint[] }) {
  const [projectId, setProjectId] = useState('');
  const [range, setRange] = useState(30);
  // Shared, so that pointing at a scan in one chart shows it in the other too
  const [active, setActive] = useState<number | null>(null);

  const projects = [...new Map(scans.map((s) => [s.projectId, s.projectName]))].sort((a, b) => a[1].localeCompare(b[1]));
  const all = buildTrend(scans, projectId);
  const points = all.slice(-range);
  const shared = { points, active, onActive: setActive };
  const chooseFilter = (change: () => void) => {
    setActive(null);
    change();
  };

  return (
    <section aria-labelledby="trends" className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h2 id="trends" className="font-display text-4xl leading-none text-foreground">
          Scan by scan
        </h2>
        <div className="flex flex-wrap gap-2">
          {projects.length > 1 && (
            <select
              aria-label="Project"
              value={projectId}
              onChange={(e) => chooseFilter(() => setProjectId(e.target.value))}
              className={cn(field, 'w-auto max-w-56 rounded-full')}
            >
              <option value="">All projects</option>
              {projects.map(([id, name]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          )}
          {all.length > RANGES[0] && (
            <select
              aria-label="How many scans"
              value={range}
              onChange={(e) => chooseFilter(() => setRange(Number(e.target.value)))}
              className={cn(field, 'w-auto rounded-full')}
            >
              {RANGES.map((n) => (
                <option key={n} value={n}>
                  Last {n} scans
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      <div className="grid lg:grid-cols-2 gap-4">
        <figure className={cn(panel, 'min-w-0 p-5 sm:p-7')}>
          <figcaption>
            <h3 className="text-lg font-semibold text-foreground">{projectId ? 'Score' : 'Average score'}</h3>
            <p className="text-base text-muted-foreground">{projectId ? 'After each scan, out of 100' : 'Across all projects after each scan, out of 100'}</p>
          </figcaption>
          <Plot {...shared} label="Score after each scan" ticks={[0, 25, 50, 75, 100]}>
            {({ x, y }) => <ScoreLine points={points} x={x} y={y} active={active} />}
          </Plot>
        </figure>

        <figure className={cn(panel, 'min-w-0 p-5 sm:p-7')}>
          <figcaption>
            <h3 className="text-lg font-semibold text-foreground">Problems found</h3>
            <p className="flex flex-wrap gap-x-5 text-base text-muted-foreground">
              <Key className="bg-chart-urgent">Critical and high</Key>
              <Key className="bg-chart-other">Lower risk</Key>
            </p>
          </figcaption>
          <Plot {...shared} label="Problems found after each scan" ticks={axisTicks(Math.max(0, ...points.map((p) => p.urgent + p.other)))}>
            {({ x, y, band }) => {
              const width = Math.max(1, Math.min(24, band - 2));
              return points.map((p, i) => {
                const gap = p.urgent && p.other ? 2 : 0;
                const faded = active !== null && active !== i ? 'opacity-40' : '';
                return (
                  <g key={p.id} className={cn('transition-opacity', faded)}>
                    <Column x={x(i) - width / 2} width={width} from={y(0)} to={y(p.urgent)} rounded={!p.other} className="fill-chart-urgent" />
                    <Column x={x(i) - width / 2} width={width} from={y(p.urgent) - gap} to={y(p.urgent + p.other)} rounded className="fill-chart-other" />
                  </g>
                );
              });
            }}
          </Plot>
        </figure>
      </div>

      {points.length === 1 && <p className="text-base text-muted-foreground">There is one scan so far. Scan again after a change to see a trend.</p>}

      <details>
        <summary className="min-h-11 inline-flex items-center text-base font-semibold text-foreground underline underline-offset-4 cursor-pointer">See the numbers</summary>
        <div className={cn(panel, 'mt-2 max-h-96 overflow-auto')} tabIndex={0} role="region" aria-label="Numbers behind the charts">
          <table className="w-full text-left text-base">
            <thead className="text-sm text-muted-foreground">
              <tr>
                {['Scan', projectId ? 'Score' : 'Average score', 'Critical and high', 'Lower risk'].map((name) => (
                  <th key={name} scope="col" className="px-5 py-3 font-semibold">
                    {name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {[...points].reverse().map((p) => (
                <tr key={p.id} className="border-t border-border">
                  <th scope="row" className="px-5 py-3 font-normal">
                    <Link href={`/scans/${p.id}`} className="font-semibold underline underline-offset-4">
                      {p.projectName}
                    </Link>
                    <span className="block text-sm text-muted-foreground">{when(p.at)}</span>
                  </th>
                  <td className="px-5 py-3">{p.score}</td>
                  <td className="px-5 py-3">{p.urgent}</td>
                  <td className="px-5 py-3">{p.other}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  );
}

export function Key({ className, children }: { className: string; children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-2">
      <span aria-hidden className={cn('w-3 h-3 rounded-[4px]', className)} />
      {children}
    </span>
  );
}

interface Scale {
  x: (index: number) => number;
  y: (value: number) => number;
  /** The width each scan gets */
  band: number;
}

interface PlotProps {
  points: TrendPoint[];
  active: number | null;
  onActive: (index: number | null) => void;
  label: string;
  ticks: number[];
  children: (scale: Scale) => React.ReactNode;
}

/** The axes, pointer and keyboard handling that both charts share */
function Plot({ points, active, onActive, label, ticks, children }: PlotProps) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(box.current!);
    return () => observer.disconnect();
  }, []);

  const band = (width - LEFT - RIGHT) / points.length;
  const max = ticks[ticks.length - 1];
  const scale: Scale = {
    band,
    x: (i) => LEFT + band * (i + 0.5),
    y: (value) => HEIGHT - (value / max) * (HEIGHT - TOP),
  };
  const last = points.length - 1;
  const point = active === null ? null : points[active];

  const onKeyDown = (e: React.KeyboardEvent) => {
    const next = { ArrowLeft: (active ?? last + 1) - 1, ArrowRight: (active ?? -1) + 1, Home: 0, End: last }[e.key];
    if (e.key === 'Escape') onActive(null);
    if (next === undefined) return;
    e.preventDefault();
    onActive(Math.min(last, Math.max(0, next)));
  };

  return (
    <div
      ref={box}
      tabIndex={0}
      role="group"
      aria-label={`${label}. Use the arrow keys to read each scan.`}
      onKeyDown={onKeyDown}
      onBlur={() => onActive(null)}
      onPointerMove={(e) => {
        const at = Math.floor((e.clientX - box.current!.getBoundingClientRect().left - LEFT) / band);
        onActive(Math.min(last, Math.max(0, at)));
      }}
      onPointerLeave={() => onActive(null)}
      className="relative mt-6 rounded-xl touch-pan-y"
      style={{ height: HEIGHT + 30 }}
    >
      {width > 0 && (
        <svg aria-hidden width={width} height={HEIGHT + 30} className="block overflow-visible">
          {ticks.map((tick) => (
            <g key={tick}>
              <line x1={LEFT} x2={width - RIGHT} y1={scale.y(tick)} y2={scale.y(tick)} className="stroke-border" />
              <text x={LEFT - 10} y={scale.y(tick) + 5} textAnchor="end" className="fill-muted-foreground text-sm tabular-nums">
                {tick}
              </text>
            </g>
          ))}
          {active !== null && <line x1={scale.x(active)} x2={scale.x(active)} y1={TOP} y2={HEIGHT} className="stroke-muted-foreground" />}
          {children(scale)}
          <text x={points.length > 1 ? LEFT : scale.x(0)} y={HEIGHT + 24} textAnchor={points.length > 1 ? 'start' : 'middle'} className="fill-muted-foreground text-sm">
            {shortDate(points[0].at)}
          </text>
          {points.length > 1 && (
            <text x={width - RIGHT} y={HEIGHT + 24} textAnchor="end" className="fill-muted-foreground text-sm">
              {shortDate(points[last].at)}
            </text>
          )}
        </svg>
      )}
      <div
        aria-live="polite"
        className={cn(
          'absolute z-10 -top-2 w-52 p-3.5 rounded-2xl bg-background border border-border shadow-xl text-sm text-foreground pointer-events-none',
          !point && 'sr-only'
        )}
        style={point ? { left: Math.min(Math.max(0, scale.x(active!) + (scale.x(active!) > width / 2 ? -222 : 14)), Math.max(0, width - 208)) } : undefined}
      >
        {point && (
          <>
            <p className="font-semibold break-words">{point.projectName}</p>
            <p className="mb-2 text-muted-foreground">{when(point.at)}</p>
            <p className="flex justify-between">
              Score <strong>{point.score}</strong>
            </p>
            <p className="flex justify-between">
              Critical and high <strong>{point.urgent}</strong>
            </p>
            <p className="flex justify-between">
              Lower risk <strong>{point.other}</strong>
            </p>
          </>
        )}
      </div>
    </div>
  );
}

function ScoreLine({ points, x, y, active }: { points: TrendPoint[]; x: Scale['x']; y: Scale['y']; active: number | null }) {
  const line = points.map((p, i) => `${i ? 'L' : 'M'}${x(i)} ${y(p.score)}`).join('');
  const last = points.length - 1;
  return (
    <>
      <path d={`${line}L${x(last)} ${y(0)}L${x(0)} ${y(0)}Z`} className="fill-brand opacity-10" />
      <path d={line} fill="none" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" pathLength={1} className="stroke-brand animate-draw [stroke-dasharray:1]" />
      {points.map((p, i) =>
        points.length <= 12 || i === last || i === active ? (
          <circle key={p.id} cx={x(i)} cy={y(p.score)} r={i === active ? 6 : 4.5} strokeWidth={2} className="fill-brand stroke-surface" />
        ) : null
      )}
      {active === null && (
        <text x={x(last)} y={y(points[last].score) + (points[last].score > 85 ? 24 : -13)} textAnchor="middle" className="fill-foreground text-base font-semibold">
          {points[last].score}
        </text>
      )}
    </>
  );
}

function Column({ x, width, from, to, rounded, className }: { x: number; width: number; from: number; to: number; rounded: boolean; className: string }) {
  const height = from - to;
  if (height <= 0) return null;
  const r = rounded ? Math.min(4, width / 2, height) : 0;
  return (
    <path
      d={`M${x} ${from}V${to + r}Q${x} ${to} ${x + r} ${to}H${x + width - r}Q${x + width} ${to} ${x + width} ${to + r}V${from}Z`}
      className={className}
    />
  );
}
