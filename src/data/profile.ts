export interface SkillGroup {
  category: string;
  items: string[];
}

export interface EducationEntry {
  degree: string;
  school: string;
  period: string;
  honors: string;
}

export interface ExperienceEntry {
  role: string;
  organization: string;
  location: string;
  period: string;
  bullets: string[];
}

export const PROFILE = {
  fullName: 'Dwight Jairo C. Pingul',
  shortName: 'Dwight',
  handle: 'yatoyataro',
  role: 'Software Developer | Backend-Focused',
  // Privacy: province-level only. No phone/email in the client bundle —
  // anything shipped to the browser is scrapeable. Contact routes through
  // the public profiles below; the CV is emailed on request via the
  // cv-mailer Cloudflare Worker (see workers/cv-mailer/).
  location: 'Pampanga, PH',
  terminalUrl: 'https://yatoyataro.github.io/portfolio_terminal/',
  // Home page loaded inside the YATO-OS browser app (chrome-less iframe).
  browserHomeUrl: 'https://yatoyataro.github.io/pixel_computer_view_portfolio/',
  githubUrl: 'https://github.com/yatoyataro',
  linkedinUrl: 'https://linkedin.com/in/dwightjairopingul',
  portraitUrl: './assets/portrait-profile-photo.jpg',
  pixelPortraitUrl: './assets/sprites/characters/player-portrait.png',
  summary:
    'Computer Science graduate (Magna Cum Laude) focused on backend systems, full-stack web engineering, and Python desktop tooling. Experienced in building RESTful APIs with Express 5, TypeScript, and PostgreSQL, serverless Cloudflare edge backends, and automated test suites using Vitest, Playwright, and pytest.',
  education: [
    {
      degree: 'Bachelor of Science in Computer Science',
      school: 'Pampanga State University',
      period: '2022–2026',
      honors: "Magna Cum Laude, Consistent Dean's Lister",
    },
  ] as EducationEntry[],
  experience: [
    {
      role: 'General Services Unit Intern',
      organization: 'PhilHealth Regional Office-III',
      location: 'Pampanga, Philippines',
      period: 'Jan 2026 – Mar 2026',
      bullets: [
        'Resolved regional equipment asset categorization and tracking discrepancies across facilities by designing standardized digital tracking templates and maintaining audit-ready logs.',
        'Supported regional staff with system encoding, software troubleshooting, and operational logistics.',
      ],
    },
  ] as ExperienceEntry[],
  skills: [
    {
      category: 'Languages',
      items: ['TypeScript', 'JavaScript', 'Python', 'SQL (PostgreSQL, MySQL)', 'PHP', 'HTML/CSS'],
    },
    {
      category: 'Backend & Cloud',
      items: [
        'Node.js',
        'Express 5',
        'RESTful APIs',
        'JWT/CSRF Auth',
        'Cloudflare Workers',
        'Durable Objects',
        'D1',
      ],
    },
    {
      category: 'Frontend & Desktop',
      items: ['React', 'Preact', 'Vite', 'Tailwind CSS', 'CustomTkinter', 'Pillow', 'Astro'],
    },
    {
      category: 'Testing & DevOps',
      items: ['Vitest', 'Playwright', 'pytest', 'Zod', 'Docker', 'Git', 'GitHub Actions CI/CD', 'PyInstaller'],
    },
  ] as SkillGroup[],
} as const;
