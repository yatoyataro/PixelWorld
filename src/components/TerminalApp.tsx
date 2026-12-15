import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { useExternalLink } from './ExternalLinkProvider';
import { useTypewriter, type CliActionChip, type TypewriterEntry } from '../hooks/useTypewriter';
import { PROFILE } from '../data/profile';
import { achievementStore } from '../achievements/achievementStore';
import { PROJECTS, getCabinetLayout, type ProjectItem } from '../data/projects';
import { CERTIFICATIONS } from '../data/certifications';
import { GAMES_PLAYED, MANHWA_COLLECTION } from '../data/hobbies';

const BASE_COMMANDS = [
  'help',
  'about',
  'projects',
  'view',
  'inspect',
  'cat',
  'show',
  'skills',
  'certs',
  'hobbies',
  'minchu',
  'open',
  'clear',
];

// Example slugs & keywords in terminal copy are DERIVED from the data modules so
// this copy follows the data instead of drifting from it (audit M4). Each
// semantic lookup falls back to the first list entry so examples stay valid.
export const EXAMPLE_PROJECT = PROJECTS[0]?.id ?? 'project';
const EXAMPLE_SKILL =
  PROFILE.skills[0]?.items[0]?.split(' ')[0].toLowerCase() ?? 'skill';
const EXAMPLE_MANHWA =
  (MANHWA_COLLECTION.find((m) => m.tags.includes('Cats')) ?? MANHWA_COLLECTION[0])?.id ?? 'manhwa';
const EXAMPLE_ISEKAI =
  (MANHWA_COLLECTION.find((m) => m.tags.includes('Isekai')) ?? MANHWA_COLLECTION[1])?.id ?? 'manhwa';
const EXAMPLE_PIXEL_GAME =
  (GAMES_PLAYED.find((g) => g.tags.some((t) => t.toLowerCase().includes('pixel'))) ?? GAMES_PLAYED[0])
    ?.id ?? 'game';
const EXAMPLE_SURVIVAL_GAME =
  (GAMES_PLAYED.find((g) => g.genre.toLowerCase().includes('survival')) ?? GAMES_PLAYED[0])?.id ??
  'game';
const EXAMPLE_CERT = CERTIFICATIONS[0]?.id ?? 'cert';
const EXAMPLE_TERMINAL_URL = PROFILE.terminalUrl.replace(/^https?:\/\//, '');
// First word of each skill category — the `skills <category>` filter & Tab candidates.
const SKILL_CATEGORY_WORDS = [
  ...new Set(PROFILE.skills.map((g) => g.category.toLowerCase().split(' ')[0])),
];
// How many manhwa titles the `hobbies` summary shows inline before "+N more".
const MANHWA_PREVIEW_COUNT = 7;

const WELCOME_LINES: TypewriterEntry[] = [
  { kind: 'accent', text: 'YATO-OS v3.0 // KOORUI BUILT-IN WORKSTATION TERMINAL' },
  {
    kind: 'out',
    text: `Type "help" for commands, or try "projects", "view ${EXAMPLE_PROJECT}", "skills ${SKILL_CATEGORY_WORDS[1] ?? SKILL_CATEGORY_WORDS[0]}", or "hobbies games".`,
  },
  {
    kind: 'muted',
    text: 'Tip: Use ↑/↓ for command history and Tab to autocomplete commands & project slugs.',
  },
];

function findProject(query: string): ProjectItem | undefined {
  const q = query.trim().toLowerCase();
  if (!q) return undefined;
  const num = Number(q);
  if (Number.isInteger(num) && num >= 1 && num <= PROJECTS.length) {
    return PROJECTS[num - 1];
  }
  return (
    PROJECTS.find((p) => p.id.toLowerCase() === q || p.drawerCode.toLowerCase() === q) ??
    PROJECTS.find(
      (p) => p.id.toLowerCase().includes(q) || p.title.toLowerCase().includes(q)
    )
  );
}

export function TerminalApp({ onOpenProjectInCabinet }: { onOpenProjectInCabinet: (projectId: string) => void }) {
  const { requestExternalNavigation } = useExternalLink();
  const { lines, isTyping, enqueue, clear: clearTypewriter, skip } = useTypewriter(WELCOME_LINES);
  const [input, setInput] = useState('');
  const [history, setHistory] = useState<string[]>([]);
  const [historyCursor, setHistoryCursor] = useState(-1);
  const [crtTheme, setCrtTheme] = useState<'mint' | 'amber' | 'cyan'>('mint');
  const lastHobbyListRef = useRef<'manhwa' | 'games'>('manhwa');

  const rootRef = useRef<HTMLDivElement>(null);
  const outputRef = useRef<HTMLDivElement>(null);
  const welcomeQueuedRef = useRef(false);

  useEffect(() => {
    if (outputRef.current) {
      outputRef.current.scrollTop = outputRef.current.scrollHeight;
    }
  }, [lines]);

  // The welcome boots when the terminal view first becomes visible — the app
  // mounts with the PC on the (hidden) desktop, so typing must wait for the
  // view switch, not for the mount.
  useEffect(() => {
    const el = rootRef.current;
    if (!el || welcomeQueuedRef.current) return;
    const queueWelcome = () => {
      if (welcomeQueuedRef.current) return;
      welcomeQueuedRef.current = true;
      enqueue(WELCOME_LINES);
    };
    if (typeof IntersectionObserver === 'undefined') {
      queueWelcome();
      return;
    }
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        io.disconnect();
        queueWelcome();
      }
    });
    io.observe(el);
    return () => io.disconnect();
  }, [enqueue]);

  // The blinking block cursor sits at the end of the newest incomplete text
  // (the single line the queue is revealing) and exists only while typing.
  const cursorLineId = isTyping
    ? (lines.find((l) => l.revealed < l.text.length)?.id ?? null)
    : null;

  const renderProjectDossier = (p: ProjectItem, push: (entries: TypewriterEntry[]) => void) => {
    const actions: CliActionChip[] = [
      { label: 'GitHub Repo ↗', kind: 'external', url: p.repoUrl },
      ...(p.liveUrl ? [{ label: 'Live Site ↗', kind: 'external' as const, url: p.liveUrl }] : []),
      ...(p.downloadUrl
        ? [{ label: p.downloadLabel ?? 'Download ↗', kind: 'external' as const, url: p.downloadUrl }]
        : []),
      { label: '[Open in Filing Cabinet]', kind: 'cabinet', projectId: p.id },
    ];

    push([
      {
        kind: 'accent',
        text: `=== ${p.drawerCode} :: ${p.title.toUpperCase()} [${p.lifecycle} · ${p.year}] ===`,
      },
      { kind: 'out', text: `Role    : ${p.role} (${p.type})` },
      { kind: 'out', text: `Summary : ${p.overview}` },
      { kind: 'out', text: `Stack   : ${p.stack.join(', ')}` },
      { kind: 'accent', text: 'Highlights:' },
      ...p.highlights.map((h) => ({ kind: 'out' as const, text: `  • ${h}` })),
      { kind: 'muted', text: 'Quick actions:', actions },
    ]);
  };

  const handleViewCommand = (argRaw: string, push: (entries: TypewriterEntry[]) => void) => {
    const arg = argRaw.trim();
    if (!arg) {
      push([
        {
          kind: 'out',
          text: `Usage: view <project|1-${PROJECTS.length}> | view skill <tech> | view cert <name|1-${CERTIFICATIONS.length}> | view hobby <name>`,
        },
      ]);
      return;
    }

    const lower = arg.toLowerCase();

    // 1. view skill <tech>
    if (lower.startsWith('skill ')) {
      const techQ = arg.slice(6).trim().toLowerCase();
      const matchingGroups = PROFILE.skills
        .map((g) => ({
          category: g.category,
          matches: g.items.filter((i) => i.toLowerCase().includes(techQ)),
        }))
        .filter((g) => g.matches.length > 0);
      const matchingProjects = PROJECTS.filter((p) =>
        p.stack.some((t) => t.toLowerCase().includes(techQ))
      );

      if (matchingGroups.length === 0 && matchingProjects.length === 0) {
        push([{ kind: 'out', text: `No skill or project matched "${arg.slice(6).trim()}".` }]);
        return;
      }

      push([
        { kind: 'accent', text: `=== SKILL TRACE :: ${arg.slice(6).trim().toUpperCase()} ===` },
        ...(matchingGroups.length > 0
          ? matchingGroups.map((g) => ({
              kind: 'out' as const,
              text: `  Category [${g.category}]: ${g.matches.join(', ')}`,
            }))
          : []),
        {
          kind: 'accent',
          text: `Used in ${matchingProjects.length} project(s):`,
        },
        ...(matchingProjects.length > 0
          ? matchingProjects.map((p) => ({
              kind: 'out' as const,
              text: `  • [${p.drawerCode}] ${p.title} (${p.year}) — type "view ${p.id}"`,
            }))
          : [{ kind: 'muted' as const, text: '  (Used across coursework/tooling outside indexed repos)' }]),
      ]);
      return;
    }

    // 2. view cert <name|id>
    if (lower.startsWith('cert ')) {
      const q = arg.slice(5).trim().toLowerCase();
      const num = Number(q);
      const cert =
        Number.isInteger(num) && num >= 1 && num <= CERTIFICATIONS.length
          ? CERTIFICATIONS[num - 1]
          : CERTIFICATIONS.find(
              (c) =>
                c.id.toLowerCase().includes(q) ||
                c.title.toLowerCase().includes(q) ||
                c.issuer.toLowerCase().includes(q)
            );
      if (!cert) {
        push([
          { kind: 'out', text: `No certificate matched "${arg.slice(5).trim()}". Try "certs" first.` },
        ]);
        return;
      }
      const actions: CliActionChip[] = cert.verifyUrl
        ? [{ label: 'Verify Online ↗', kind: 'external', url: cert.verifyUrl }]
        : [];
      push([
        { kind: 'accent', text: `=== CERTIFICATE :: ${cert.title.toUpperCase()} ===` },
        { kind: 'out', text: `Issuer  : ${cert.issuer}` },
        { kind: 'out', text: `Date    : ${cert.date}` },
        ...(cert.credentialId ? [{ kind: 'out' as const, text: `ID      : ${cert.credentialId}` }] : []),
        { kind: 'out', text: `Summary : ${cert.summary}`, actions: actions.length ? actions : undefined },
      ]);
      return;
    }

    // 3. view game / view manhwa / view hobby <name|id>
    const isGameCmd = lower.startsWith('game ');
    const isManhwaCmd = lower.startsWith('manhwa ') || lower.startsWith('manga ');
    const isHobbyCmd = lower.startsWith('hobby ');
    if (isGameCmd || isManhwaCmd || isHobbyCmd) {
      const rawQ = isGameCmd
        ? arg.slice(5).trim()
        : isManhwaCmd
          ? arg.slice(lower.startsWith('manhwa ') ? 7 : 6).trim()
          : arg.slice(6).trim();
      const q = rawQ.toLowerCase();
      const num = Number(q);
      const isNum = Number.isInteger(num) && num >= 1;

      const pushManhwa = (manhwa: (typeof MANHWA_COLLECTION)[number]) => {
        push([
          { kind: 'accent', text: `=== ${manhwa.type.toUpperCase()} :: ${manhwa.title.toUpperCase()} ===` },
          {
            kind: 'out',
            text: `Status : ${manhwa.status}${manhwa.chapters ? ` (${manhwa.chapters})` : ''}${manhwa.rating ? ` · ★ ${manhwa.rating}` : ''}`,
          },
          { kind: 'out', text: `Tags   : ${manhwa.tags.join(', ')}` },
          { kind: 'out', text: `Notes  : ${manhwa.note}` },
        ]);
      };

      const pushGame = (game: (typeof GAMES_PLAYED)[number]) => {
        const achText = game.achievements
          ? `${game.achievements.unlocked}/${game.achievements.total} (${Math.round(
              (game.achievements.unlocked / Math.max(1, game.achievements.total)) * 100
            )}%)`
          : null;
        push([
          { kind: 'accent', text: `=== GAME :: ${game.title.toUpperCase()} ===` },
          { kind: 'out', text: `Genre  : ${game.genre}${game.platform ? ` [${game.platform}]` : ''}` },
          ...(game.hoursPlayed
            ? [
                {
                  kind: 'out' as const,
                  text: `Played : ${game.hoursPlayed}${game.lastPlayed ? ` · Last played ${game.lastPlayed}` : ''}`,
                },
              ]
            : []),
          ...(achText
            ? [{ kind: 'out' as const, text: `Achiev : ${achText}${game.status ? ` · ${game.status}` : ''}` }]
            : game.status
              ? [{ kind: 'out' as const, text: `Status : ${game.status}` }]
              : []),
          { kind: 'out', text: `Vibe   : ${game.vibe}` },
          { kind: 'out', text: `Tags   : ${game.tags.join(', ')}` },
          { kind: 'out', text: `Notes  : ${game.note}` },
        ]);
      };

      const findManhwa = () =>
        isNum && num <= MANHWA_COLLECTION.length
          ? MANHWA_COLLECTION[num - 1]
          : MANHWA_COLLECTION.find(
              (m) => m.id.toLowerCase().includes(q) || m.title.toLowerCase().includes(q)
            );
      const findGame = () =>
        isNum && num <= GAMES_PLAYED.length
          ? GAMES_PLAYED[num - 1]
          : GAMES_PLAYED.find(
              (g) => g.id.toLowerCase().includes(q) || g.title.toLowerCase().includes(q)
            );

      if (isGameCmd) {
        const g = findGame();
        if (g) {
          pushGame(g);
          return;
        }
      } else if (isManhwaCmd) {
        const m = findManhwa();
        if (m) {
          pushManhwa(m);
          return;
        }
      } else {
        // Respect whichever list the user last browsed (`hobbies games` vs `hobbies manhwa`) for numeric IDs!
        const checkGamesFirst = isNum && lastHobbyListRef.current === 'games';
        if (checkGamesFirst) {
          const g = findGame();
          if (g) {
            pushGame(g);
            return;
          }
        }
        const m = findManhwa();
        if (m) {
          pushManhwa(m);
          return;
        }
        const g = findGame();
        if (g) {
          pushGame(g);
          return;
        }
      }
      push([
        {
          kind: 'out',
          text: `No hobby matched "${rawQ}". Try "hobbies games", "hobbies manhwa", "view game 1", or "view manhwa 1".`,
        },
      ]);
      return;
    }

    // 4. Default: view project by slug, title, or 1-based number
    const proj = findProject(arg);
    if (proj) {
      renderProjectDossier(proj, push);
      return;
    }

    push([
      {
        kind: 'out',
        text: `Nothing matched "${arg}". Try "projects" then "view ${EXAMPLE_PROJECT}" or "view 1", "view skill ${EXAMPLE_SKILL}", "view cert ${EXAMPLE_CERT}", or "view hobby ${EXAMPLE_MANHWA}".`,
      },
    ]);
  };

  const runCommand = (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed) return;

    setHistory((prev) => (prev[prev.length - 1] === trimmed ? prev : [...prev, trimmed]));
    setHistoryCursor(-1);

    const [head, ...rest] = trimmed.split(/\s+/);
    const cmd = head.toLowerCase();
    const argStr = rest.join(' ');

    // `clear` resets to a freshly typed welcome and echoes nothing (as before).
    if (cmd === 'clear') {
      clearTypewriter();
      return;
    }

    // One typed group per command: the echo types character-by-character, the
    // output lines cascade in behind it. Collect everything first so the
    // typewriter fast-forwards only the PREVIOUS command's pending output.
    const out: TypewriterEntry[] = [];
    const push = (entries: TypewriterEntry[]) => {
      out.push(...entries);
    };

    switch (cmd) {
      case 'help':
        push([
          { kind: 'accent', text: 'AVAILABLE COMMANDS & ALIASES:' },
          { kind: 'out', text: '  about                  - Developer bio, education & PhilHealth internship' },
          { kind: 'out', text: '  projects               - Numbered + slugged list of all Active & Archived projects' },
          { kind: 'out', text: '  view <name|id>         - Inspect full project dossier (aliases: inspect, cat, show)' },
          { kind: 'out', text: '  view skill <tech>      - Show projects using a given technology' },
          { kind: 'out', text: `  view cert <name|1-${CERTIFICATIONS.length}>   - Show certificate details & verification link` },
          { kind: 'out', text: '  view game <name|id>    - Show game playtime, achievements & notes' },
          { kind: 'out', text: '  view manhwa <name|id>  - Show manhwa/manga rating, tags & notes' },
          { kind: 'out', text: '  view hobby <name|id>   - Search games & manhwa together' },
          { kind: 'out', text: '  skills [category]      - List skills (e.g. "skills backend", "skills languages")' },
          { kind: 'out', text: '  certs                  - List framed certifications' },
          { kind: 'out', text: '  hobbies [manhwa|manga|games] - Browse bookshelf titles by category' },
          { kind: 'out', text: '  neofetch               - PixelWorld system & portfolio summary card' },
          { kind: 'out', text: '  stats                  - Projects, Steam playtime & manhwa library rollup' },
          { kind: 'out', text: '  theme [mint|amber|cyan]- Switch CRT phosphor color scheme' },
          { kind: 'out', text: '  random                 - Pick a random project, game, or manhwa to inspect' },
          { kind: 'out', text: '  minchu                 - Check on Minchu the silver tabby cat' },
          { kind: 'out', text: '  open                   - Open external portfolio_terminal (with confirmation)' },
          { kind: 'out', text: '  clear (or Ctrl+L)      - Clear terminal output' },
          {
            kind: 'muted',
            text: `Examples: "view ${EXAMPLE_PROJECT}", "view 2", "view skill ${EXAMPLE_SKILL}", "view hobby ${EXAMPLE_MANHWA}"`,
          },
        ]);
        break;

      case 'about':
        push([
          { kind: 'accent', text: `${PROFILE.fullName} — ${PROFILE.role}` },
          { kind: 'out', text: `Location : ${PROFILE.location}` },
          {
            kind: 'out',
            text: `Education: ${PROFILE.education[0].degree}, ${PROFILE.education[0].school} (${PROFILE.education[0].honors})`,
          },
          {
            kind: 'out',
            text: `Intern   : ${PROFILE.experience[0].role} @ ${PROFILE.experience[0].organization} (${PROFILE.experience[0].period})`,
          },
          { kind: 'out', text: 'CV       : Request via email in the About modal (delivered as PDF attachment)' },
          {
            kind: 'muted',
            text: 'Profiles:',
            actions: [
              { label: 'GitHub ↗', kind: 'external', url: PROFILE.githubUrl },
              { label: 'LinkedIn ↗', kind: 'external', url: PROFILE.linkedinUrl },
              { label: 'Portfolio Terminal ↗', kind: 'external', url: PROFILE.terminalUrl },
            ],
          },
        ]);
        break;

      case 'projects': {
        const { cabinetCount, emptySlots } = getCabinetLayout(PROJECTS.length);
        push([
          {
            kind: 'accent',
            text: `PROJECTS (${PROJECTS.length} total across ${cabinetCount} cabinets · ${emptySlots} empty slots):`,
          },
          ...PROJECTS.map((p, idx) => ({
            kind: 'out' as const,
            text: `  ${String(idx + 1).padStart(2, ' ')}. [${p.lifecycle.padEnd(8)}] ${p.title} (${p.year})  — slug: ${p.id}`,
          })),
          {
            kind: 'muted',
            text: `Type "view <name|id>" (e.g. "view ${EXAMPLE_PROJECT}" or "view 1") to inspect full details.`,
          },
        ]);
        break;
      }

      case 'view':
      case 'inspect':
      case 'cat':
      case 'show':
        handleViewCommand(argStr, push);
        break;

      case 'skills': {
        const filter = argStr.trim().toLowerCase();
        const groups = filter
          ? PROFILE.skills.filter((g) => g.category.toLowerCase().includes(filter))
          : PROFILE.skills;
        if (groups.length === 0) {
          push([
            {
              kind: 'out',
              text: `No skill category matched "${argStr}". Available: ${PROFILE.skills.map((g) => g.category).join(', ')}`,
            },
          ]);
        } else {
          push([
            { kind: 'accent', text: filter ? `TECHNICAL SKILLS (${filter.toUpperCase()}):` : 'TECHNICAL SKILLS:' },
            ...groups.map((s) => ({
              kind: 'out' as const,
              text: `  ${s.category.padEnd(18)}: ${s.items.join(', ')}`,
            })),
            {
              kind: 'muted',
              text: `Tip: Run "view skill <tech>" (e.g. "view skill ${EXAMPLE_SKILL}") to see which projects use it.`,
            },
          ]);
        }
        break;
      }

      case 'certs':
        push([
          { kind: 'accent', text: `CERTIFICATIONS (${CERTIFICATIONS.length}):` },
          ...CERTIFICATIONS.map((c, idx) => ({
            kind: 'out' as const,
            text: `  ${idx + 1}. ${c.title} — ${c.issuer} (${c.date})`,
          })),
          {
            kind: 'muted',
            text: `Tip: Run "view cert 1" or "view cert ${EXAMPLE_CERT}" for credential details & verify links.`,
          },
        ]);
        break;

      case 'hobbies': {
        const sub = argStr.trim().toLowerCase();
        if (sub === 'games') {
          lastHobbyListRef.current = 'games';
          push([
            { kind: 'accent', text: `GAMES PLAYED (${GAMES_PLAYED.length}):` },
            ...GAMES_PLAYED.map((g, i) => ({
              kind: 'out' as const,
              text: `  ${String(i + 1).padStart(2, ' ')}. ${g.title} (${g.genre}${g.hoursPlayed ? ` · ${g.hoursPlayed}` : ''})`,
            })),
            {
              kind: 'muted',
              text: `Tip: Type "view game 1", "view game ${EXAMPLE_PIXEL_GAME}", or "view hobby ${EXAMPLE_SURVIVAL_GAME}" for notes.`,
            },
          ]);
        } else if (sub === 'manhwa' || sub === 'manga') {
          lastHobbyListRef.current = 'manhwa';
          push([
            { kind: 'accent', text: `MANHWA & MANGA (${MANHWA_COLLECTION.length}):` },
            ...MANHWA_COLLECTION.map((m, i) => ({
              kind: 'out' as const,
              text: `  ${String(i + 1).padStart(2, ' ')}. ${m.title} [${m.type}${m.chapters ? ` · ${m.chapters}` : ''}]`,
            })),
            {
              kind: 'muted',
              text: `Tip: Type "view manhwa 1", "view manhwa ${EXAMPLE_MANHWA}", or "view hobby ${EXAMPLE_ISEKAI}" for notes.`,
            },
          ]);
        } else {
          const gamesPreview = GAMES_PLAYED.slice(0, MANHWA_PREVIEW_COUNT).map((g) => g.title);
          const gamesRest = GAMES_PLAYED.length - gamesPreview.length;
          const manhwaPreview = MANHWA_COLLECTION.slice(0, MANHWA_PREVIEW_COUNT).map((m) => m.title);
          const manhwaRest = MANHWA_COLLECTION.length - manhwaPreview.length;
          push([
            { kind: 'accent', text: 'HOBBY BOOKSHELF SUMMARY:' },
            {
              kind: 'out',
              text: `  Games (${GAMES_PLAYED.length}) : ${gamesPreview.join(', ')}${
                gamesRest > 0 ? ` + ${gamesRest} more` : ''
              }`,
            },
            {
              kind: 'out',
              text: `  Manhwa (${MANHWA_COLLECTION.length}): ${manhwaPreview.join(', ')}${
                manhwaRest > 0 ? ` + ${manhwaRest} more` : ''
              }`,
            },
            {
              kind: 'muted',
              text: 'Try "hobbies games", "hobbies manhwa", "view game 1", or "view manhwa 1".',
            },
          ]);
        }
        break;
      }

      case 'neofetch':
        achievementStore.recordCliNeofetch();
        push([
          { kind: 'accent', text: '   /\\_/\\     yato@pixelworld' },
          { kind: 'out', text: '  ( ^.^ )    --------------------------' },
          { kind: 'out', text: '  (> ♥ <)    OS      : YATO-OS v3.2 (HD-2D WebGL)' },
          { kind: 'out', text: '             Stack   : React 19 · Three.js · TypeScript' },
          { kind: 'out', text: `             Cabinet : ${PROJECTS.length} Projects (${getCabinetLayout(PROJECTS.length).cabinetCount} Steel Units)` },
          { kind: 'out', text: `             Shelf   : ${GAMES_PLAYED.length} Games · ${MANHWA_COLLECTION.length} Manhwa/Manga` },
          { kind: 'out', text: '             Games   : Minchu Snake · Minchu Run · Logic Gates (50 stages)' },
          { kind: 'out', text: `             Theme   : ${crtTheme.toUpperCase()} Phosphor` },
        ]);
        break;

      case 'stats': {
        const totalHrs = Math.round(
          GAMES_PLAYED.reduce((acc, g) => {
            const m = g.hoursPlayed?.replace(/,/g, '').match(/([\d.]+)/);
            return acc + (m ? Number(m[1]) : 0);
          }, 0)
        );
        const totalAch = GAMES_PLAYED.reduce((acc, g) => acc + (g.achievements?.unlocked ?? 0), 0);
        push([
          { kind: 'accent', text: 'PIXELWORLD TELEMETRY ROLLUP:' },
          { kind: 'out', text: `  Projects     : ${PROJECTS.length} documented (${PROJECTS.filter((p) => p.lifecycle === 'ACTIVE').length} active)` },
          { kind: 'out', text: `  Certifications: ${CERTIFICATIONS.length} verified credentials` },
          { kind: 'out', text: `  Games Shelf  : ${GAMES_PLAYED.length} titles · ~${totalHrs.toLocaleString()}+ hrs · ${totalAch} achievements` },
          { kind: 'out', text: `  Manhwa Shelf : ${MANHWA_COLLECTION.length} SFW titles (MAL synced)` },
        ]);
        break;
      }

      case 'theme': {
        const next = argStr.trim().toLowerCase();
        if (next === 'mint' || next === 'amber' || next === 'cyan') {
          setCrtTheme(next);
          achievementStore.recordCliTheme(next);
          push([{ kind: 'accent', text: `Switched CRT phosphor theme to ${next.toUpperCase()}.` }]);
        } else {
          push([{ kind: 'out', text: 'Usage: theme [mint|amber|cyan] (e.g. "theme amber")' }]);
        }
        break;
      }

      case 'random': {
        const roll = Math.random();
        if (roll < 0.34) {
          const p = PROJECTS[Math.floor(Math.random() * PROJECTS.length)];
          push([{ kind: 'muted', text: '🎲 Random Project Pick:' }]);
          renderProjectDossier(p, push);
        } else if (roll < 0.67) {
          const g = GAMES_PLAYED[Math.floor(Math.random() * GAMES_PLAYED.length)];
          push([
            { kind: 'accent', text: `🎲 RANDOM GAME :: ${g.title.toUpperCase()}` },
            { kind: 'out', text: `Genre  : ${g.genre}${g.hoursPlayed ? ` · ${g.hoursPlayed}` : ''}` },
            { kind: 'out', text: `Notes  : ${g.note}` },
          ]);
        } else {
          const m = MANHWA_COLLECTION[Math.floor(Math.random() * MANHWA_COLLECTION.length)];
          push([
            { kind: 'accent', text: `🎲 RANDOM ${m.type.toUpperCase()} :: ${m.title.toUpperCase()}` },
            { kind: 'out', text: `Status : ${m.status}${m.chapters ? ` (${m.chapters})` : ''}` },
            { kind: 'out', text: `Notes  : ${m.note}` },
          ]);
        }
        break;
      }

      case 'minchu':
        push([
          { kind: 'accent', text: '  /\\_/\\   MINCHU STATUS: COZY & ALERT' },
          { kind: 'out', text: ' ( o.o )  Coat: Silver-grey ticked tabby • Black collar w/ silver tag' },
          { kind: 'out', text: '  > ^ <   Favorite spot: Cool ceramic floor tiles & sliding-door hideout' },
        ]);
        break;

      case 'sudo':
        achievementStore.unlock('sudo-rejected');
        push([
          { kind: 'accent', text: '[ACCESS DENIED] yato is not in the sudoers file.' },
          {
            kind: 'out',
            text: 'Root privileges are strictly held by Minchu. Offer tuna to escalate privileges.',
          },
        ]);
        break;

      case 'matrix':
      case 'hack':
      case 'konami':
      case 'coffee':
        achievementStore.unlock('matrix-hacker');
        push([
          { kind: 'accent', text: '01011001 01000001 01010100 01001111 // OVERRIDE ACCEPTED' },
          {
            kind: 'out',
            text:
              cmd === 'coffee'
                ? '☕ Brewing 16-bit iced coffee... compiling TypeScript at 200% speed!'
                : 'Follow the silver tabby. You just tripped a secret YATO-OS easter egg.',
          },
        ]);
        break;

      case 'open':
        requestExternalNavigation(PROFILE.terminalUrl, 'External Portfolio Terminal');
        push([
          { kind: 'muted', text: `Opened confirmation dialog for ${EXAMPLE_TERMINAL_URL}.` },
        ]);
        break;

      default:
        push([
          { kind: 'out', text: `Command not found: "${cmd}". Type "help" for available commands.` },
        ]);
    }

    enqueue([{ kind: 'cmd', text: `yato@pixelworld:~$ ${trimmed}` }, ...out]);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    runCommand(input);
    setInput('');
  };

  const handleInputKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.ctrlKey && e.key.toLowerCase() === 'l') {
      e.preventDefault();
      clearTypewriter();
      return;
    }
    // ↑ / ↓ Command History
    if (e.key === 'ArrowUp') {
      if (history.length === 0) return;
      e.preventDefault();
      const nextCursor = historyCursor === -1 ? history.length - 1 : Math.max(0, historyCursor - 1);
      setHistoryCursor(nextCursor);
      setInput(history[nextCursor]);
      return;
    }
    if (e.key === 'ArrowDown') {
      if (historyCursor === -1) return;
      e.preventDefault();
      if (historyCursor + 1 >= history.length) {
        setHistoryCursor(-1);
        setInput('');
      } else {
        const nextCursor = historyCursor + 1;
        setHistoryCursor(nextCursor);
        setInput(history[nextCursor]);
      }
      return;
    }

    // Tab Autocomplete for commands, project slugs, skill categories & hobbies.
    // Never trap keyboard focus (WCAG 2.1.2): only intercept forward Tab when
    // there is an actual completion to insert.
    if (e.key === 'Tab') {
      if (e.shiftKey) return;
      const raw = input.trimStart();
      if (!raw) return;
      const parts = raw.split(/\s+/);
      let completed: string | null = null;

      if (parts.length === 1) {
        const match = BASE_COMMANDS.find((c) => c.startsWith(parts[0].toLowerCase()));
        if (match) {
          completed =
            match +
            (['view', 'inspect', 'cat', 'show', 'skills', 'hobbies'].includes(match) ? ' ' : '');
        }
      } else {
        const cmd = parts[0].toLowerCase();
        const last = parts[parts.length - 1].toLowerCase();

        if (['view', 'inspect', 'cat', 'show'].includes(cmd)) {
          if (parts.length === 2) {
            const pool = ['skill', 'cert', 'hobby', ...PROJECTS.map((p) => p.id)];
            const match = pool.find((item) => item.toLowerCase().startsWith(last));
            if (match) {
              completed = `${parts[0]} ${match}${['skill', 'cert', 'hobby'].includes(match) ? ' ' : ''}`;
            }
          } else if (parts[1].toLowerCase() === 'skill') {
            const skills = PROFILE.skills.flatMap((g) => g.items.map((s) => s.split(' ')[0].toLowerCase()));
            const match = skills.find((s) => s.startsWith(last));
            if (match) completed = `${parts[0]} skill ${match}`;
          } else if (parts[1].toLowerCase() === 'cert') {
            const match = CERTIFICATIONS.find((c) => c.id.toLowerCase().startsWith(last));
            if (match) completed = `${parts[0]} cert ${match.id}`;
          } else if (parts[1].toLowerCase() === 'hobby') {
            const pool = [...MANHWA_COLLECTION.map((m) => m.id), ...GAMES_PLAYED.map((g) => g.id)];
            const match = pool.find((h) => h.startsWith(last));
            if (match) completed = `${parts[0]} hobby ${match}`;
          }
        } else if (cmd === 'skills') {
          const match = SKILL_CATEGORY_WORDS.find((c) => c.startsWith(last));
          if (match) completed = `skills ${match}`;
        } else if (cmd === 'hobbies') {
          const cats = ['manhwa', 'games'];
          const match = cats.find((c) => c.startsWith(last));
          if (match) completed = `hobbies ${match}`;
        }
      }

      if (completed !== null && completed !== input) {
        e.preventDefault();
        setInput(completed);
      }
    }
  };

  return (
    <div className={`crt-cli crt-cli--${crtTheme}`} ref={rootRef}>
      <div
        className="crt-cli__output"
        ref={outputRef}
        tabIndex={-1}
        onPointerDown={skip}
        onKeyDown={skip}
      >
        {lines.map((line) => (
          <div key={line.id} className={`crt-cli__line crt-cli__line--${line.kind}`}>
            <div>
              {line.text.slice(0, line.revealed)}
              {line.id === cursorLineId && (
                <span className="crt-cursor" data-pc="cursor" aria-hidden="true" />
              )}
            </div>
            {line.revealed === line.text.length && line.actions && (
              <div className="crt-inline-actions">
                {line.actions.map((act) => (
                  <button
                    key={act.label}
                    type="button"
                    className="crt-action-chip"
                    onClick={() => {
                      if (act.kind === 'external' && act.url) {
                        requestExternalNavigation(act.url, act.label);
                      } else if (act.kind === 'cabinet' && act.projectId) {
                        onOpenProjectInCabinet(act.projectId);
                      }
                    }}
                  >
                    {act.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="crt-cli__chips">
        {[
          'help',
          'about',
          'projects',
          `view ${EXAMPLE_PROJECT}`,
          'skills',
          'certs',
          'hobbies',
          'minchu',
          'clear',
        ].map(
          (cmd) => (
            <button
              key={cmd}
              type="button"
              className="crt-chip"
              onClick={() => runCommand(cmd)}
            >
              {cmd}
            </button>
          )
        )}
      </div>

      <form className="crt-cli__form" onSubmit={handleSubmit}>
        <span className="crt-cli__prompt">yato@pixelworld:~$</span>
        <input
          type="text"
          className="crt-cli__input"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleInputKeyDown}
          placeholder="type a command (Tab to autocomplete)..."
          aria-label="Local CLI command input"
        />
        <button type="submit" className="pixel-btn pixel-btn--accent">
          RUN
        </button>
      </form>
    </div>
  );
}
