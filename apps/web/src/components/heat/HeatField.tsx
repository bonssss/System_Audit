'use client';

import React, { useEffect, useRef } from 'react';
import { cn } from '@/lib/utils';

export interface HotSpot {
  title: string;
  place: string;
  /** Position on the field, both from -1 to 1 */
  x: number;
  z: number;
  /** How serious it is, from 0 to 1. Sets the height of the peak. */
  heat: number;
}

interface HeatFieldProps {
  spots: HotSpot[];
  showLabels?: boolean;
  /** 0 looks across the field, 1 looks straight down with only the hot spots left */
  progress?: React.RefObject<number>;
  isPaused?: boolean;
  className?: string;
}

const CODE = `import { db } from './db';
import { requireUser } from './auth';

export async function listOrders(req, res) {
  const user = await requireUser(req);
  const page = Number(req.query.page) || 1;
  const rows = await db.query(
    "SELECT * FROM orders WHERE user_id = '" + user.id + "'"
  );
  if (rows.length === 0) {
    return res.json({ orders: [], page });
  }
  const orders = rows.map((row) => ({
    id: row.id,
    total: formatMoney(row.total_cents),
    placedAt: new Date(row.created_at),
  }));
  res.json({ orders, page });
}

function formatMoney(cents) {
  return (cents / 100).toFixed(2);
}

export class Cart {
  constructor(items = []) {
    this.items = items;
  }
  add(product, quantity = 1) {
    const found = this.items.find((i) => i.id === product.id);
    if (found) found.quantity += quantity;
    else this.items.push({ ...product, quantity });
  }
  get total() {
    return this.items.reduce((sum, i) => sum + i.price * i.quantity, 0);
  }
}
`.split('\n');

const COLS = 312;
const ROWS = 120;
const CHAR_W = 0.44;
const LINE_H = 0.86;
const SPREAD_X = 36;
const SPREAD_Z = 17;
const RADIUS = 5.6;
const EDGE = (COLS * CHAR_W) / 2;
const MAX_SPOTS = 6;

const VERTEX = `
attribute vec4 a;
uniform mat4 m;
uniform vec3 spots[${MAX_SPOTS}];
uniform vec2 pointer;
uniform float time, front, sweep, lift, size, shift, flat_, spread;
varying float heat, glyph, alpha;
void main() {
  float peak = 0.0;
  for (int i = 0; i < ${MAX_SPOTS}; i++) {
    vec2 d = a.xy - spots[i].xy;
    peak += spots[i].z * exp(-dot(d, d) / spread);
  }
  peak *= smoothstep(0.0, 9.0, front - a.x);
  float beam = exp(-pow((a.x - sweep) / 2.6, 2.0));
  vec2 q = a.xy - pointer;
  float touch = exp(-dot(q, q) / 40.0);
  float swell = sin(a.x * 0.13 + time * 0.5) * cos(a.y * 0.16 - time * 0.35);
  float y = peak * lift + (1.0 - flat_) * (swell * 0.7 + touch * 2.2 + beam * 1.4);
  heat = clamp(peak + beam * 0.42 + touch * 0.3 + max(a.w, 0.0) * 0.1, 0.0, 1.15);
  glyph = a.z;
  gl_Position = m * vec4(a.x, y, a.y, 1.0);
  gl_Position.y += shift * gl_Position.w;
  gl_PointSize = size / gl_Position.w;
  float depth = 1.0 - smoothstep(60.0, 128.0, gl_Position.w);
  float cold = mix(0.95, 0.10, flat_) * step(0.0, a.w);
  alpha = mix(cold, 1.0, smoothstep(0.12, 0.5, heat)) * depth;
}`;

const FRAGMENT = `
precision mediump float;
uniform sampler2D atlas;
varying float heat, glyph, alpha;
vec3 ramp(float h) {
  vec3 c = mix(vec3(0.40, 0.30, 0.80), vec3(0.66, 0.15, 0.52), smoothstep(0.08, 0.28, h));
  c = mix(c, vec3(0.96, 0.24, 0.17), smoothstep(0.26, 0.48, h));
  c = mix(c, vec3(1.0, 0.56, 0.10), smoothstep(0.46, 0.70, h));
  c = mix(c, vec3(1.0, 0.87, 0.36), smoothstep(0.68, 0.90, h));
  return mix(c, vec3(1.0, 0.98, 0.90), smoothstep(0.92, 1.1, h));
}
void main() {
  float g = floor(glyph + 0.5);
  vec2 cell = vec2(mod(g, 16.0), floor(g / 16.0));
  float ink = texture2D(atlas, (cell + gl_PointCoord) / vec2(16.0, 6.0)).a;
  gl_FragColor = vec4(ramp(heat), ink * alpha);
}`;

const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const ease = (t: number) => t * t * (3 - 2 * t);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** One point per character, laid out as real source files side by side */
function buildPoints() {
  const data: number[] = [];
  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
      const file = Math.floor(col / 52);
      const line = CODE[(row + file * 11) % CODE.length];
      const code = line.charCodeAt(col % 52) - 32;
      const isInk = code > 0 && code < 96;
      // Blanks get a character too, marked with -1, which only shows inside a peak so that peaks look solid
      const glyph = isInk ? code : 1 + ((row * 31 + col * 17) % 94);
      data.push((col - COLS / 2) * CHAR_W, (row - ROWS / 2) * LINE_H, glyph, isInk ? Math.random() : -1);
    }
  }
  return new Float32Array(data);
}

function buildAtlas() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 384;
  const ctx = canvas.getContext('2d')!;
  ctx.font = '600 52px "JetBrains Mono", ui-monospace, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff';
  for (let i = 1; i < 95; i++) ctx.fillText(String.fromCharCode(32 + i), (i % 16) * 64 + 32, Math.floor(i / 16) * 64 + 34);
  return canvas;
}

function link(gl: WebGLRenderingContext) {
  const program = gl.createProgram()!;
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  return gl.getProgramParameter(program, gl.LINK_STATUS) ? program : null;
}

/** A thermal view of source code: every character is a point, and problems rise as hot peaks. Decorative. */
export function HeatField({ spots, showLabels = false, progress, isPaused = false, className }: HeatFieldProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const labelRefs = useRef<(HTMLDivElement | null)[]>([]);
  const paused = useRef(isPaused);
  const wake = useRef<() => void>(() => {});

  useEffect(() => {
    paused.current = isPaused;
    wake.current();
  }, [isPaused]);

  useEffect(() => {
    const canvas = canvasRef.current!;
    const gl = canvas.getContext('webgl', { alpha: true, antialias: false, premultipliedAlpha: false });
    const program = gl && link(gl);
    if (!gl || !program) {
      // Without WebGL, still show where the heat is
      const glows = spots.map(
        (s) => `radial-gradient(circle at ${50 + s.x * 40}% ${72 + s.z * 16}%, #ffd447 0, #ff5a26 ${s.heat * 3}%, #8b1f6e ${s.heat * 7}%, transparent ${s.heat * 14}%)`
      );
      canvas.style.background = glows.join(', ');
      return;
    }

    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const points = buildPoints();
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, points, gl.STATIC_DRAW);
    const attribute = gl.getAttribLocation(program, 'a');
    gl.enableVertexAttribArray(attribute);
    gl.vertexAttribPointer(attribute, 4, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    // The atlas isn't a power of two high, so it can't have mipmaps
    const uploadAtlas = () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, buildAtlas());
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    uploadAtlas();
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    const uniform = Object.fromEntries(
      ['m', 'spots', 'pointer', 'time', 'front', 'sweep', 'lift', 'size', 'shift', 'flat_', 'spread'].map((n) => [n, gl.getUniformLocation(program, n)])
    );

    let width = 0;
    let height = 0;
    let placed: { x: number; z: number; heat: number }[] = [];
    const resize = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = Math.max(1, Math.round(width * ratio));
      canvas.height = Math.max(1, Math.round(height * ratio));
      gl.viewport(0, 0, canvas.width, canvas.height);
      // Narrow screens see less of the field, so the peaks move closer together
      const squeeze = clamp(width / Math.max(1, height) / 1.6, 0.25, 1);
      placed = spots.slice(0, MAX_SPOTS).map((s) => ({ x: s.x * SPREAD_X * squeeze, z: s.z * SPREAD_Z, heat: s.heat }));
    };

    const isLate = (s: HotSpot) => s.x < 0.3 || s.heat < 0.6;
    const isTall = () => height > width;
    const target = { x: 0, z: 0, on: 0 };
    const pointer = { x: 0, z: 0, on: 0 };
    let camera = { matrix: new Float32Array(16), eye: [0, 0, 0], right: [1, 0, 0], up: [0, 1, 0], forward: [0, 0, -1], shift: 0 };
    const focal = 1 / Math.tan((38 * Math.PI) / 360);

    const aim = (p: number) => {
      const pitch = mix(0.36, 1.45, ease(p));
      const yaw = mix(-0.2, 0, ease(p));
      const distance = mix(74, 70, p);
      const back = [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)];
      const eye = back.map((v) => v * distance);
      const right = [Math.cos(yaw), 0, -Math.sin(yaw)];
      const up = [
        back[1] * right[2] - back[2] * right[1],
        back[2] * right[0] - back[0] * right[2],
        back[0] * right[1] - back[1] * right[0],
      ];
      const dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
      const fx = focal / (width / Math.max(1, height));
      const [near, far] = [1, 300];
      const k = (far + near) / (near - far);
      const matrix = new Float32Array(16);
      for (let c = 0; c < 3; c++) {
        matrix[c * 4] = right[c] * fx;
        matrix[c * 4 + 1] = up[c] * focal;
        matrix[c * 4 + 2] = back[c] * k;
        matrix[c * 4 + 3] = -back[c];
      }
      matrix[12] = -dot(right, eye) * fx;
      matrix[13] = -dot(up, eye) * focal;
      matrix[14] = -dot(back, eye) * k + (2 * far * near) / (near - far);
      matrix[15] = dot(back, eye);
      camera = { matrix, eye, right, up, forward: back.map((v) => -v), shift: mix(isTall() ? -0.62 : -0.4, 0, ease(p)) };
    };

    const onPointer = (e: PointerEvent) => {
      const box = canvas.getBoundingClientRect();
      const nx = ((e.clientX - box.left) / box.width) * 2 - 1;
      const ny = 1 - ((e.clientY - box.top) / box.height) * 2 - camera.shift;
      const ray = [0, 1, 2].map(
        (i) => camera.forward[i] + (camera.right[i] * nx * (width / height)) / focal + (camera.up[i] * ny) / focal
      );
      const t = -camera.eye[1] / ray[1];
      target.on = t > 0 && t < 200 ? 1 : 0;
      if (target.on) Object.assign(target, { x: camera.eye[0] + ray[0] * t, z: camera.eye[2] + ray[2] * t });
    };

    let time = 0;
    let last = 0;
    let shown = progress?.current ?? 0;
    let frame = 0;
    let isVisible = true;

    const draw = (now: number) => {
      frame = 0;
      const step = Math.min(0.05, (now - last) / 1000 || 0);
      last = now;
      if (!still && !paused.current) time += step;
      shown = still ? 0 : mix(shown, progress?.current ?? 0, 1 - Math.exp(-step * 9));
      const follow = 1 - Math.exp(-step * 7);
      pointer.x = mix(pointer.x, target.x, follow);
      pointer.z = mix(pointer.z, target.z, follow);
      pointer.on = mix(pointer.on, target.on, follow);
      aim(shown);

      // The first pass uncovers the peaks, and later ones only light up what they cross
      const travel = still ? 1 : clamp(time / 2.6);
      const front = mix(-EDGE - 4, EDGE + 14, travel);
      const again = (time - 2.6) % 9;
      const sweep = still ? 999 : travel < 1 ? front : again > 5 ? mix(-EDGE - 8, EDGE + 8, (again - 5) / 4) : 999;
      const lift = mix(isTall() ? 10 : 15, 1.5, ease(shown));
      // On wide screens the headline covers the left side, so those peaks and the small ones wait until it has gone
      const rise = placed.map((s, i) => s.heat * (showLabels && !isTall() && isLate(spots[i]) ? ease(clamp((shown - 0.16) / 0.2)) : 1));
      const values = new Float32Array(MAX_SPOTS * 3);
      placed.forEach((s, i) => values.set([s.x, s.z, rise[i]], i * 3));
      gl.uniform3fv(uniform.spots, values);
      const flat = ease(clamp((shown - 0.25) / 0.5));

      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniformMatrix4fv(uniform.m, false, camera.matrix);
      gl.uniform2f(uniform.pointer, pointer.on > 0.02 ? pointer.x : 9999, pointer.z);
      gl.uniform1f(uniform.spread, (isTall() ? 0.36 : 1) * RADIUS * RADIUS);
      gl.uniform1f(uniform.time, time);
      gl.uniform1f(uniform.front, front);
      gl.uniform1f(uniform.sweep, sweep);
      gl.uniform1f(uniform.lift, lift);
      gl.uniform1f(uniform.shift, camera.shift);
      gl.uniform1f(uniform.flat_, flat);
      gl.uniform1f(uniform.size, 0.95 * focal * canvas.height * 0.5);
      gl.drawArrays(gl.POINTS, 0, points.length / 4);

      labelRefs.current.forEach((label, i) => {
        const spot = placed[i];
        if (!label || !spot) return;
        const at = [spot.x, rise[i] * lift + 1, spot.z];
        const m = camera.matrix;
        const clip = [0, 1, 3].map((r) => m[r] * at[0] + m[4 + r] * at[1] + m[8 + r] * at[2] + m[12 + r]);
        const x = ((clip[0] / clip[2]) * 0.5 + 0.5) * width;
        const y = (0.5 - (clip[1] / clip[2] + camera.shift) * 0.5) * height;
        label.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
        // Near the right edge the box hangs to the left of its line instead
        const box = label.lastElementChild as HTMLElement;
        const over = Math.max(0, x + box.offsetWidth - width + 4);
        box.style.marginLeft = `${-Math.min(over, box.offsetWidth - 24)}px`;
        const waits = isTall() || isLate(spots[i]);
        label.style.opacity = String(waits ? clamp((shown - 0.26) / 0.1) : clamp((front - spot.x - 6) / 6));
      });

      const settled = Math.abs(shown - (progress?.current ?? 0)) < 0.001;
      if (isVisible && !still && !(paused.current && settled)) frame = requestAnimationFrame(draw);
    };
    const start = () => {
      if (!frame) frame = requestAnimationFrame(draw);
    };
    wake.current = start;

    const sizes = new ResizeObserver(() => {
      resize();
      start();
    });
    sizes.observe(canvas);
    const visibility = new IntersectionObserver(([entry]) => {
      isVisible = entry.isIntersecting;
      if (isVisible) start();
    });
    visibility.observe(canvas);
    // The web font may arrive after the first frame
    document.fonts?.load('600 52px "JetBrains Mono"').then(() => {
      if (gl.isContextLost()) return;
      uploadAtlas();
      start();
    }, () => {});
    const onScroll = () => isVisible && start();
    window.addEventListener('scroll', onScroll, { passive: true });
    if (!still) window.addEventListener('pointermove', onPointer, { passive: true });

    return () => {
      cancelAnimationFrame(frame);
      wake.current = () => {};
      sizes.disconnect();
      visibility.disconnect();
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('pointermove', onPointer);
    };
  }, [spots, progress, showLabels]);

  return (
    <div aria-hidden className={cn('absolute inset-0 overflow-hidden pointer-events-none', className)}>
      <canvas ref={canvasRef} className="w-full h-full" />
      {showLabels &&
        spots.map((spot, i) => (
          <div
            key={spot.title}
            ref={(el) => {
              labelRefs.current[i] = el;
            }}
            className={cn('absolute left-0 top-0 opacity-0', i > 2 && 'hidden sm:block')}
          >
            <span className="absolute left-0 bottom-0 w-px h-12 bg-white/70" />
            <span className="absolute left-0 bottom-12 -translate-x-3 w-max max-w-[15rem] px-3 py-2 rounded-md bg-[#fff6dc] text-[#160b22] text-sm leading-snug">
              <span className="block font-semibold">{spot.title}</span>
              <span className="block font-mono">{spot.place}</span>
            </span>
          </div>
        ))}
    </div>
  );
}
