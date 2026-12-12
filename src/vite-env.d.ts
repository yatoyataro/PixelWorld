/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Public base URL of the cv-mailer Cloudflare Worker (see workers/cv-mailer/). */
  readonly VITE_CV_API_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
