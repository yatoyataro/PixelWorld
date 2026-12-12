import { useCallback, useEffect, useRef, useState } from 'react';

/** A clickable action chip rendered under a CLI line once the line lands. */
export type CliActionChip = {
  label: string;
  kind: 'external' | 'cabinet';
  url?: string;
  projectId?: string;
};

/** One terminal output line as the CLI produces it. */
export type TypewriterEntry = {
  kind: 'cmd' | 'out' | 'accent' | 'muted';
  text: string;
  actions?: CliActionChip[];
};

/** A terminal line plus how much of it the typewriter has revealed so far. */
export type TypewriterLine = TypewriterEntry & { id: number; revealed: number };

export interface TypewriterOptions {
  /** ms per character on the first line of a group */
  charMs?: number;
  /** per-line reveal delay for the remaining lines of a group */
  staggerMs?: number;
  /** ceiling that compresses the stagger of very large groups */
  groupCapMs?: number;
}

type RevealTask =
  | { id: number; mode: 'chars'; charMs: number }
  | { id: number; mode: 'line'; lineMs: number };

const DEFAULTS = { charMs: 13, staggerMs: 45, groupCapMs: 1200 } as const;
// A backgrounded tab or a stalled frame must never dump the whole backlog in
// one frame: replay at most this much typing per animation frame.
const MAX_FRAME_MS = 100;

const prefersReducedMotion = () =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Terminal typewriter pacing, driven by a single rAF loop with an elapsed-time
 * accumulator so reveal speed is frame-rate independent. The first line of
 * every queued group types character-by-character; the rest cascade in
 * line-by-line (stagger compressed for very large groups). Anything still
 * pending is flushed the moment new output is enqueued or skip() is called,
 * so key/command spam can never wedge the queue or drop lines. Under
 * `prefers-reduced-motion` every group is fully revealed the instant it lands.
 */
export function useTypewriter(welcome: TypewriterEntry[], opts?: TypewriterOptions) {
  const [lines, setLines] = useState<TypewriterLine[]>([]);
  const [isTyping, setIsTyping] = useState(false);

  const linesRef = useRef<TypewriterLine[]>([]);
  const indexByIdRef = useRef(new Map<number, number>());
  const queueRef = useRef<RevealTask[]>([]);
  const nextIdRef = useRef(1);
  const rafRef = useRef(0);
  const lastTsRef = useRef(0);
  const accRef = useRef(0);
  const optsRef = useRef<{ charMs: number; staggerMs: number; groupCapMs: number }>({
    charMs: DEFAULTS.charMs,
    staggerMs: DEFAULTS.staggerMs,
    groupCapMs: DEFAULTS.groupCapMs,
  });
  optsRef.current = {
    charMs: opts?.charMs ?? DEFAULTS.charMs,
    staggerMs: opts?.staggerMs ?? DEFAULTS.staggerMs,
    groupCapMs: opts?.groupCapMs ?? DEFAULTS.groupCapMs,
  };
  const welcomeRef = useRef(welcome);
  welcomeRef.current = welcome;

  const applyReveals = useCallback((updates: Array<{ id: number; revealed: number }>) => {
    if (updates.length === 0) return;
    let arr = linesRef.current;
    for (const u of updates) {
      const i = indexByIdRef.current.get(u.id);
      if (i === undefined || arr[i].revealed === u.revealed) continue;
      if (arr === linesRef.current) arr = arr.slice();
      arr[i] = { ...arr[i], revealed: u.revealed };
    }
    if (arr === linesRef.current) return;
    linesRef.current = arr;
    setLines(arr);
  }, []);

  /** Reveal every pending line in full and empty the queue. */
  const flushQueue = useCallback(() => {
    const q = queueRef.current;
    if (q.length === 0) return false;
    queueRef.current = [];
    accRef.current = 0;
    applyReveals(
      q.map((t) => {
        const i = indexByIdRef.current.get(t.id);
        const line = i !== undefined ? linesRef.current[i] : undefined;
        return { id: t.id, revealed: line ? line.text.length : 0 };
      })
    );
    return true;
  }, [applyReveals]);

  const startLoop = useCallback(() => {
    if (rafRef.current) return;
    lastTsRef.current = performance.now();
    accRef.current = 0;
    const step = (ts: number) => {
      rafRef.current = 0;
      accRef.current += Math.min(ts - lastTsRef.current, MAX_FRAME_MS);
      lastTsRef.current = ts;
      const q = queueRef.current;
      const updates: Array<{ id: number; revealed: number }> = [];
      while (q.length > 0 && accRef.current > 0) {
        const task = q[0];
        const i = indexByIdRef.current.get(task.id);
        const line = i !== undefined ? linesRef.current[i] : undefined;
        if (!line) {
          q.shift();
          continue;
        }
        if (task.mode === 'chars') {
          const remaining = line.text.length - line.revealed;
          if (remaining <= 0) {
            q.shift();
            continue;
          }
          const n = Math.floor(accRef.current / task.charMs);
          if (n < 1) break;
          const take = Math.min(n, remaining);
          accRef.current -= take * task.charMs;
          updates.push({ id: task.id, revealed: line.revealed + take });
          if (take === remaining) q.shift();
          continue;
        }
        if (accRef.current >= task.lineMs) {
          accRef.current -= task.lineMs;
          updates.push({ id: task.id, revealed: line.text.length });
          q.shift();
          continue;
        }
        break;
      }
      // One state commit per frame regardless of how many lines advanced.
      applyReveals(updates);
      if (queueRef.current.length > 0) {
        rafRef.current = requestAnimationFrame(step);
      } else {
        setIsTyping(false);
      }
    };
    rafRef.current = requestAnimationFrame(step);
  }, [applyReveals]);

  const appendEntries = useCallback(
    (entries: TypewriterEntry[]) => {
      if (entries.length === 0) return;
      const { charMs, staggerMs, groupCapMs } = optsRef.current;
      const instant = prefersReducedMotion();
      const base = nextIdRef.current;
      const start = linesRef.current.length;
      const fresh: TypewriterLine[] = entries.map((e, i) => ({
        ...e,
        id: base + i,
        revealed: instant ? e.text.length : 0,
      }));
      nextIdRef.current = base + entries.length;
      linesRef.current = linesRef.current.concat(fresh);
      fresh.forEach((l, i) => indexByIdRef.current.set(l.id, start + i));
      setLines(linesRef.current);
      if (instant) return;
      const stagger = Math.min(staggerMs, groupCapMs / entries.length);
      const tasks: RevealTask[] = fresh.map((l, i) =>
        i === 0 ? { id: l.id, mode: 'chars', charMs } : { id: l.id, mode: 'line', lineMs: stagger }
      );
      queueRef.current = queueRef.current.concat(tasks);
      setIsTyping(true);
      startLoop();
    },
    [startLoop]
  );

  /** Fast-forward anything pending, then queue a new typed group. */
  const enqueue = useCallback(
    (entries: TypewriterEntry[]) => {
      flushQueue();
      appendEntries(entries);
    },
    [flushQueue, appendEntries]
  );

  /** Reset to the welcome group, re-typed. */
  const clear = useCallback(() => {
    queueRef.current = [];
    accRef.current = 0;
    setIsTyping(false);
    linesRef.current = [];
    indexByIdRef.current = new Map();
    setLines([]);
    appendEntries(welcomeRef.current);
  }, [appendEntries]);

  /** Flush all pending output instantly. */
  const skip = useCallback(() => {
    if (flushQueue()) setIsTyping(false);
  }, [flushQueue]);

  // A StrictMode remount (or any unmount/remount cycle) can strand a non-empty
  // queue without its rAF loop — resume it instead of waiting forever.
  useEffect(() => {
    if (queueRef.current.length > 0 && !rafRef.current) startLoop();
  }, [startLoop]);

  useEffect(
    () => () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    },
    []
  );

  return { lines, isTyping, enqueue, clear, skip };
}
