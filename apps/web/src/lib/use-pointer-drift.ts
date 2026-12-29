import { RefObject, useEffect } from 'react';

/** Sets --x and --y on the element, which follow the pointer smoothly from -1 to 1 */
export function usePointerDrift(ref: RefObject<HTMLElement | null>, isPaused = false) {
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || isPaused) return;
    const el = ref.current!;
    let frame = 0;
    const now = { x: 0, y: 0 };
    const goal = { x: 0, y: 0 };
    const step = () => {
      now.x += (goal.x - now.x) * 0.07;
      now.y += (goal.y - now.y) * 0.07;
      el.style.setProperty('--x', now.x.toFixed(3));
      el.style.setProperty('--y', now.y.toFixed(3));
      frame = Math.abs(goal.x - now.x) + Math.abs(goal.y - now.y) > 0.004 ? requestAnimationFrame(step) : 0;
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      goal.x = (e.clientX / window.innerWidth) * 2 - 1;
      goal.y = (e.clientY / window.innerHeight) * 2 - 1;
      if (!frame) frame = requestAnimationFrame(step);
    };
    el.addEventListener('pointermove', onMove);
    return () => {
      cancelAnimationFrame(frame);
      el.removeEventListener('pointermove', onMove);
    };
  }, [ref, isPaused]);
}
