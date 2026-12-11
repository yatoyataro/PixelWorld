export type ProjectLifecycle = 'ACTIVE' | 'ARCHIVED';

export interface ProjectItem {
  id: string;
  drawerCode: string;
  title: string;
  year: string;
  date: string;
  type: string;
  role: string;
  lifecycle: ProjectLifecycle;
  statusLabel: 'ONLINE' | 'SOURCE_AVAILABLE' | 'ARCHIVED';
  tagline: string;
  accentColor: string;
  stack: string[];
  overview: string;
  highlights: string[];
  architectureNotes: string[];
  previewImage?: string;
  previewAlt?: string;
  repoUrl: string;
  liveUrl?: string;
  downloadUrl?: string;
  downloadLabel?: string;
}

export const DRAWERS_PER_CABINET = 3;

export function getCabinetLayout(projectCount: number) {
  const cabinetCount = Math.max(1, Math.ceil(projectCount / DRAWERS_PER_CABINET));
  const totalSlots = cabinetCount * DRAWERS_PER_CABINET;
  const emptySlots = Math.max(0, totalSlots - projectCount);
  return { cabinetCount, totalSlots, emptySlots };
}

/**
 * Full deduplicated project index merged from:
 * 1. GitHub (github.com/yatoyataro)
 * 2. Portfolio Terminal (yatoyataro.github.io/portfolio_terminal)
 * 3. CV (private reference copy, gitignored)
 */
export const PROJECTS: ProjectItem[] = [
  {
    id: 'cachedeck',
    drawerCode: 'FILE-01',
    title: 'CacheDeck',
    year: '2026',
    date: 'Dec 2026',
    type: 'AI flashcard & spaced repetition studio',
    role: 'Full stack & AI systems engineer',
    lifecycle: 'ACTIVE',
    statusLabel: 'ONLINE',
    tagline:
      'AI-assisted flashcard and SM-2 spaced repetition studio built on Hono, Neon (Postgres/Auth/Storage), and NVIDIA NIM.',
    accentColor: '#5ce1e6',
    stack: [
      'TypeScript',
      'React',
      'Hono',
      'Neon Postgres',
      'NVIDIA NIM',
      'TanStack Query',
      'Tailwind CSS',
      'Zod',
      'Satori / Resvg',
      'Vitest',
    ],
    overview:
      'Modern cloud-synced study studio supporting multi-format AI deck generation (PDF, DOCX, TXT, Markdown up to 20 MB), SM-2 spaced repetition scheduling, public deck sharing, and Anki/JSON/CSV import-export.',
    highlights: [
      'Multi-format AI deck generation via NVIDIA NIM (Fast/Balanced/Deep presets) with paragraph-aware parallel chunking and a 48s shared deadline budget to prevent 504 timeouts.',
      'Pure SM-2 spaced repetition engine tracking ease-factors, streaks, due queues, and auto-flagging weak cards below 50% accuracy.',
      'Unified Hono serverless API backed by Neon Serverless Postgres, Neon Auth, S3-compatible Neon Object Storage, and 20 Vitest unit tests.',
    ],
    architectureNotes: [
      'Fault-tolerant LLM JSON salvager with brace-depth recovery and crypto.randomInt MCQ option shuffling.',
      'Dual-path auth verification (local jose JWKS JWT checks + SHA-256 60s Neon Auth cache) and atomic ON CONFLICT upserts.',
      'Dynamic 1200x630 social-crawler OG cards generated on-demand via Satori + @resvg/resvg-wasm.',
    ],
    previewImage: './assets/projects/cachedeck.webp',
    previewAlt: 'CacheDeck AI flashcard & SM-2 spaced repetition studio interface',
    repoUrl: 'https://github.com/yatoyataro/CacheDeck',
    liveUrl: 'https://cachedeck.vercel.app',
  },
  {
    id: 'brainplay',
    drawerCode: 'FILE-02',
    title: 'BrainPlay',
    year: '2026',
    date: 'Nov 2026',
    type: 'Casual learning PWA & multiplayer edge engine',
    role: 'Full stack & edge systems engineer',
    lifecycle: 'ACTIVE',
    statusLabel: 'ONLINE',
    tagline:
      'Zero-cost, zero-PII offline-first learning PWA with 2–50 player real-time rooms on Cloudflare Workers & Durable Objects.',
    accentColor: '#f5c84c',
    stack: [
      'TypeScript',
      'Preact',
      'Vite',
      'IndexedDB',
      'Cloudflare Workers',
      'Durable Objects',
      'Cloudflare D1',
      'WebSockets',
      'Vitest',
      'Playwright',
    ],
    overview:
      'An edge-powered educational Progressive Web App combining resilient offline IndexedDB state and 4,000+ curated flashcards (EN/KO/JA context & trivia) with real-time multiplayer WebSocket rooms.',
    highlights: [
      'Built offline-first PWA architecture with Service Worker shell caching, local IndexedDB spaced repetition, and automatic local fallback when edge quotas are hit.',
      'Engineered 2–50 player real-time multiplayer rooms coordinated via Cloudflare Durable Objects WebSockets and D1 token verification/rate limiting.',
      'Backed by unit, Cloudflare Worker integration, and Playwright browser E2E test suites.',
    ],
    architectureNotes: [
      'Build-time romanization pipelines for Revised Romanization (KO) and Hepburn Romaji (JA).',
      'Durable Objects maintain synchronized room state and leaderboards at the edge without central polling.',
      'Production Cloudflare D1 bindings and strict allowed-origin policies verified in automated E2E runs.',
    ],
    previewImage: './assets/projects/brainplay.webp',
    previewAlt: 'BrainPlay live multiplayer room with flashcard, timer bar, and leaderboard',
    repoUrl: 'https://github.com/yatoyataro/brainplay',
    liveUrl: 'https://prb005-brainplay.pages.dev',
  },
  {
    id: 'cashback-detective-v1',
    drawerCode: 'FILE-03',
    title: 'Cashback Detective v1',
    year: '2026',
    date: 'Oct 2026',
    type: 'AI-assisted cashback investigation platform',
    role: 'Backend & systems engineer',
    lifecycle: 'ACTIVE',
    statusLabel: 'ONLINE',
    tagline:
      'Type-safe Express 5 + Neon PostgreSQL RESTful backend API for investigating mock cashback disputes with AI policy reasoning.',
    accentColor: '#7cf29c',
    stack: [
      'Node.js 22',
      'TypeScript',
      'Express 5',
      'Vue 3',
      'PostgreSQL (Neon)',
      'Zod',
      'JWT / CSRF',
      'Docker',
      'Vitest',
    ],
    overview:
      'Full-stack financial transaction investigation demo application pairing an Express 5 / Neon PostgreSQL API with AI policy dispute chat, strict Zod validation, and Pino structured logging.',
    highlights: [
      'Architected RESTful backend API enforcing Zod payload validation, JWT auth, session cookies, CSRF protection, Helmet headers, and rate limiting.',
      'Resolved Vercel deployment build, API route-rewrite, and trailing-slash 404 issues while automating 16 Vitest + Supertest integration cases.',
      'Hardened database repeatability using idempotent PostgreSQL ON CONFLICT DO UPDATE seeds and automated GitHub Actions + Docker checks.',
    ],
    architectureNotes: [
      'Zod request schemas isolate domain logic from malformed client payloads.',
      'Idempotent SQL seeding keeps local Docker and CI verification runs deterministic.',
      'Pino structured JSON logs trace dispute audit flows across API boundaries.',
    ],
    previewImage: './assets/projects/cashback-detective-v1.webp',
    previewAlt: 'Cashback Detective v1 audit ledger and AI policy reasoning console',
    repoUrl: 'https://github.com/yatoyataro/cashback-detective-v1',
    liveUrl: 'https://cashback-detective-v1.vercel.app',
  },
  {
    id: 'universal-image-converter',
    drawerCode: 'FILE-04',
    title: 'Universal Image Converter',
    year: '2026',
    date: 'Sep 2026',
    type: 'Windows desktop batch processing utility',
    role: 'Software engineer',
    lifecycle: 'ACTIVE',
    statusLabel: 'SOURCE_AVAILABLE',
    tagline:
      'Multi-threaded Python/CustomTkinter desktop batch image converter packaged as a standalone Windows executable.',
    accentColor: '#66d9ff',
    stack: ['Python', 'CustomTkinter', 'Pillow', 'ThreadPoolExecutor', 'pytest', 'PyInstaller'],
    overview:
      'High-reliability local Windows desktop utility for batch-converting PNG, JPG, WebP, and BMP images with drag-and-drop queues, EXIF orientation normalization, and customizable quality presets.',
    highlights: [
      'Diagnosed and eliminated cross-thread Tkinter RuntimeError crashes via a thread-safe communication queue, main-thread UI poller, background thumbnail decoding, and graceful cancellation.',
      'Improved batch reliability with EXIF orientation & color-mode normalization, collision-safe incremental naming, structured error reports, and failed-file retry queues.',
      'Refactored conversion logic into an isolated module verified by pytest suites and compiled as a standalone .exe via PyInstaller.',
    ],
    architectureNotes: [
      'Producer-consumer queue cleanly decouples Pillow worker threads from GUI rendering.',
      'Persists dark/light theme and user preferences cleanly inside Windows %APPDATA%.',
      'Supports lossless WebP encoding and max-dimension resizing presets.',
    ],
    previewImage: './assets/projects/universal-image-converter.webp',
    previewAlt: 'Universal Image Converter dark-mode CustomTkinter batch conversion window',
    repoUrl: 'https://github.com/yatoyataro/universal_image_converter',
    downloadUrl:
      'https://raw.githubusercontent.com/yatoyataro/universal_image_converter/main/dist/Universal_image_converter.exe',
    downloadLabel: 'Download Windows EXE ↓',
  },
  {
    id: 'researchlify',
    drawerCode: 'FILE-05',
    title: 'Researchlify',
    year: '2026',
    date: 'Nov 2026',
    type: 'Autonomous multi-agent discovery architecture',
    role: 'Systems & agentic architect',
    lifecycle: 'ACTIVE',
    statusLabel: 'SOURCE_AVAILABLE',
    tagline:
      'Cross-IDE multi-agent orchestration framework coordinating 13 autonomous roles for software discovery, planning, and QA audits.',
    accentColor: '#c084fc',
    stack: [
      'Python',
      'Shell',
      'Multi-Agent Systems',
      'Knowledge Graphs',
      'Graphify',
      'Markdown Schemas',
    ],
    overview:
      'Structured multi-agent engineering pipeline coordinating 13 specialized research, architecture, UX, and audit roles across Antigravity workflows and Claude Code command hooks.',
    highlights: [
      'Sequential 13-agent orchestration pipeline covering codebase research, problem framing, UX, and QA verification gates.',
      'Deterministic knowledge graph generation and repository state verification powered by Graphify.',
      'Produces dual-package handoffs (technical specifications + executive summaries) backed by evidence ledgers.',
    ],
    architectureNotes: [
      'Bridges Antigravity workflow definitions and Claude Code hooks with shared validation scripts.',
      'Enforces verifiable repository state checks between discovery stages to avoid stale assumptions.',
    ],
    previewImage: './assets/projects/researchlify.webp',
    previewAlt: 'Researchlify Graphify knowledge graph and 13-agent discovery pipeline',
    repoUrl: 'https://github.com/yatoyataro/Researchlify',
  },
  {
    id: 'portfolio-terminal',
    drawerCode: 'FILE-06',
    title: 'Portfolio Terminal',
    year: '2026',
    date: 'Dec 2026',
    type: 'Interactive terminal-themed developer portfolio',
    role: 'Frontend & systems engineer',
    lifecycle: 'ACTIVE',
    statusLabel: 'ONLINE',
    tagline:
      'Terminal-styled personal portfolio built with Astro, React, TypeScript, Biome linting, and GitHub Pages CI/CD.',
    accentColor: '#4ade80',
    stack: ['Astro', 'TypeScript', 'React', 'CSS Variables', 'Biome', 'GitHub Actions'],
    overview:
      'A fast, accessible retro-terminal web portfolio featuring boot-sequence telemetry, interactive archive dossiers with video/image previews, a verified stack provenance matrix, and static CI deployment.',
    highlights: [
      'Engineered an interactive command-console aesthetic with zero backend dependencies and automated GitHub Pages deployment.',
      'Structured modular data files for profile, projects, verified skill provenance traces, and career logs.',
      'Enforced automated Biome linting, formatting, Astro type-checking, and production build checks on every push.',
    ],
    architectureNotes: [
      'Static Astro islands keep initial payload minimal while hydrating rich interactive sections.',
      'Repository-relative base-path resolution allows fork/rename deployment with zero config edits.',
    ],
    previewImage: './assets/projects/portfolio-terminal.png',
    previewAlt: 'Dwight Jairo C. Pingul Terminal Portfolio web application preview',
    repoUrl: 'https://github.com/yatoyataro/portfolio_terminal',
    liveUrl: 'https://yatoyataro.github.io/portfolio_terminal/',
  },
  {
    id: 'calamansee',
    drawerCode: 'FILE-07',
    title: 'Calamansee',
    year: '2025',
    date: '2025',
    type: 'Android mobile app & on-device ML (BSCS Thesis)',
    role: 'Core mobile & systems developer',
    lifecycle: 'ARCHIVED',
    statusLabel: 'ARCHIVED',
    tagline:
      'BSCS capstone thesis Android app for offline real-time detection of citrus calamansi leaf diseases using on-device YOLOv11.',
    accentColor: '#a3e635',
    stack: ['Kotlin', 'Android SDK', 'CameraX', 'TensorFlow Lite', 'YOLOv11', 'Room DB', 'Material Design'],
    overview:
      'Completed BS Computer Science capstone thesis at Pampanga State University enabling farmers to scan and diagnose calamansi leaf diseases completely offline on Android hardware.',
    highlights: [
      'On-device neural network inference using YOLOv11 exported to TensorFlow Lite with GPU delegate acceleration.',
      'Custom Android CameraX pipeline with threshold corner-bracket overlays and leaf-positioning guides.',
      'Offline diagnostics history stored in Room SQLite plus a disease encyclopedia (Citrus Canker, Greening, Leaf Miner, molds) and treatment recommendations.',
    ],
    architectureNotes: [
      'Runs 100% offline in agricultural field conditions with zero cloud inference latency.',
      'Archived upon successful BSCS thesis defense (Magna Cum Laude, 2026).',
    ],
    previewImage: './assets/projects/calamansee.webp',
    previewAlt: 'Calamansee Android CameraX scanner detecting Citrus Canker via on-device YOLOv11',
    repoUrl: 'https://github.com/knneff/Calamansee',
  },
  {
    id: 'my-honorian-buddy',
    drawerCode: 'FILE-08',
    title: 'My Honorian Buddy',
    year: '2025',
    date: 'Dec 2025',
    type: 'Peer tutoring & academic matchmaking platform',
    role: 'Backend engineer',
    lifecycle: 'ARCHIVED',
    statusLabel: 'ARCHIVED',
    tagline:
      'Institutional peer tutoring platform with Python content-based AI tutor matching, scheduling, and COR verification.',
    accentColor: '#fb923c',
    stack: ['Laravel', 'PHP', 'MySQL', 'Blade', 'Tailwind CSS', 'JavaScript', 'Python'],
    overview:
      'Completed academic platform connecting university students with peer tutors through automated compatibility matching, session milestones, collaborative chat, and registration verification.',
    highlights: [
      'Integrated a Python content-based AI matchmaking algorithm scoring tutor-student subject compatibility.',
      'Built Laravel/MySQL session scheduling, milestone progress tracking, and role-based access control.',
      'Implemented automated Certificate of Registration (COR) validation workflows for student identity verification.',
    ],
    architectureNotes: [
      'Laravel MVC backend paired with MySQL relational schema and Blade/Tailwind frontend views.',
      'Archived following completion of the academic term deployment.',
    ],
    previewImage: './assets/projects/my-honorian-buddy.webp',
    previewAlt: 'My Honorian Buddy peer tutoring dashboard with AI compatibility cards and milestone progress',
    repoUrl: 'https://github.com/yatoyataro/My-Honorian-Buddy',
  },
  {
    id: 'friendque',
    drawerCode: 'FILE-09',
    title: 'FriendQue',
    year: '2025',
    date: 'Oct 2025',
    type: 'Interactive icebreaker web app',
    role: 'Solo developer',
    lifecycle: 'ARCHIVED',
    statusLabel: 'ARCHIVED',
    tagline:
      'Lightweight standalone HTML + Tailwind CSS web utility for sparking fun friend-group question prompts.',
    accentColor: '#f472b6',
    stack: ['HTML', 'Tailwind CSS', 'JavaScript'],
    overview:
      'A quick, self-contained single-page web experiment built with vanilla HTML, JavaScript, and Tailwind CSS for browsing interactive friend questions during hangouts.',
    highlights: [
      'Zero-build static single-page utility designed for instant loading on mobile and desktop browsers.',
      'Clean card-based UI styled with Tailwind CSS utility classes.',
    ],
    architectureNotes: [
      'Archived lightweight side experiment hosted on GitHub.',
    ],
    repoUrl: 'https://github.com/yatoyataro/FriendQue',
  },
  {
    id: 'bong-dental-clinic',
    drawerCode: 'FILE-10',
    title: 'Bong Dental Clinic',
    year: '2024',
    date: 'Dec 2024',
    type: 'Multi-page clinic website (Student Project)',
    role: 'Web developer',
    lifecycle: 'ARCHIVED',
    statusLabel: 'ARCHIVED',
    tagline:
      'Multi-page static dental clinic website showcasing cosmetic, orthodontic, and oral services, provider bios, FAQs, and blogs.',
    accentColor: '#38bdf8',
    stack: ['HTML', 'CSS', 'JavaScript'],
    overview:
      'Early collaborative student web development project creating a full multi-page business presence for Bong Dental Clinic with dedicated service catalogs, testimonials, FAQs, and 6 blog pages.',
    highlights: [
      'Built structured multi-page navigation covering Oral Care, Cosmetics, Orthodontics, Providers, Testimonials, FAQ, and Blog articles.',
      'Organized custom typography, image assets, and interactive client-side scripts without heavy frameworks.',
    ],
    architectureNotes: [
      'Archived foundational web coursework project from 2024.',
    ],
    repoUrl: 'https://github.com/yatoyataro/Bong-Dental-Clinic',
  },
];
