// Generates src/api/schema.gen.ts from the backend's FastAPI /openapi.json.
// Usage: VITE_API_URL=http://localhost:8000/api/v1 npm run gen:types
// (VITE_API_URL is also read from .env / .env.local.)
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { loadEnv } from 'vite';

const root = fileURLToPath(new URL('..', import.meta.url));
const env = { ...loadEnv('development', root, ''), ...process.env };

let schemaUrl = env.OPENAPI_URL;
if (!schemaUrl) {
  const apiUrl = env.VITE_API_URL;
  if (!apiUrl || !/^https?:\/\//.test(apiUrl)) {
    console.error(
      'gen:types needs an absolute VITE_API_URL (e.g. http://localhost:8000/api/v1) or OPENAPI_URL.',
    );
    process.exit(1);
  }
  schemaUrl = new URL('/openapi.json', apiUrl).toString();
}

console.log(`Generating types from ${schemaUrl}`);
execFileSync(
  process.platform === 'win32' ? 'npx.cmd' : 'npx',
  ['openapi-typescript', schemaUrl, '-o', 'src/api/schema.gen.ts'],
  { cwd: root, stdio: 'inherit', shell: process.platform === 'win32' },
);
