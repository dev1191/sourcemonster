let counter = 0;

/**
 * Deterministic, per-process unique id for DOM wiring inside .astro components.
 *
 * Prefer an explicit `id` prop for anything that might become a React island —
 * a counter can still differ between server and client render.
 */
export function uid(prefix: string): string {
  counter = (counter + 1) % Number.MAX_SAFE_INTEGER;
  return `${prefix}-${counter}`;
}
