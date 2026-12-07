export interface CertificationItem {
  id: string;
  title: string;
  issuer: string;
  date: string;
  credentialId?: string;
  verifyUrl?: string;
  imageUrl: string;
  summary: string;
  accentColor: string;
}

export const CERTIFICATIONS: CertificationItem[] = [
  {
    id: 'fcc-python',
    title: 'Python Developer Certification',
    issuer: 'freeCodeCamp.org',
    date: 'January 19, 2026',
    credentialId: 'fcc-2a3ba387-2754-4aca-8ae2-947e77f18d41',
    verifyUrl: 'https://freecodecamp.org/certification/fcc-2a3ba387-2754-4aca-8ae2-947e77f18d41/python-v9',
    imageUrl: './assets/certifications/freecodecamp-python.png',
    summary:
      'Approximately 300 hours of coursework covering Python fundamentals, data structures, algorithms, and automated test validation.',
    accentColor: '#5ce1e6',
  },
  {
    id: 'openxai-hack-node',
    title: 'OpenxAI Hack Node Global — Certificate of Participation',
    issuer: 'BlockseBlock & Web3 Sabha',
    date: 'December 2025',
    credentialId: 'BSB-4MI6X9-MHX36KEV',
    imageUrl: './assets/certifications/openxai-hack-node.png',
    summary:
      'Engineered a Next.js / TypeScript backend for local Ollama LLM inference during the OpenxAI Hack Node Global hackathon.',
    accentColor: '#d9a432',
  },
  {
    id: 'tesda-css-nc2',
    title: 'Computer System Servicing (CSS) NC II',
    issuer: 'TESDA & DepEd — Far East College of Information and Technology',
    date: 'February 9, 2022',
    imageUrl: './assets/certifications/tesda-css-nc2.jpg',
    summary:
      'Completed national competency training covering computer systems installation, network setup, server configuration, and hardware/network maintenance & repair.',
    accentColor: '#e86f38',
  },
];
