// Starts the production preview (if not already up) and a Cloudflare Quick
// Tunnel, then prints the public https URL. No Cloudflare account needed.
// For a stable custom hostname, use a named tunnel instead (see README).
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const PORT = 4173;
const ORIGIN = `http://localhost:${PORT}`;
const CLOUDFLARED_CANDIDATES = [
  process.env.CLOUDFLARED,
  'C:\\Program Files (x86)\\cloudflared\\cloudflared.exe',
  'C:\\Program Files\\cloudflared\\cloudflared.exe',
  'cloudflared',
].filter(Boolean);

function findCloudflared() {
  for (const candidate of CLOUDFLARED_CANDIDATES) {
    if (candidate === 'cloudflared') return candidate;
    if (existsSync(candidate)) return candidate;
  }
  return null;
}

async function previewUp() {
  try {
    const response = await fetch(ORIGIN, { signal: AbortSignal.timeout(1500) });
    return response.ok;
  } catch {
    return false;
  }
}

async function waitForPreview(ms) {
  const deadline = Date.now() + ms;
  while (Date.now() < deadline) {
    if (await previewUp()) return true;
    await new Promise((resolve) => setTimeout(resolve, 300));
  }
  return false;
}

const cloudflared = findCloudflared();
if (!cloudflared) {
  console.error('cloudflared not found. Install it with: winget install --id Cloudflare.cloudflared');
  process.exit(1);
}

let preview = null;
if (!(await previewUp())) {
  console.log('Starting preview server on ' + ORIGIN + ' ...');
  preview = spawn('npm', ['run', 'preview'], { shell: true, stdio: 'ignore' });
  if (!(await waitForPreview(20_000))) {
    console.error('Preview server did not answer on ' + ORIGIN + '. Run "npm run build" first.');
    preview.kill();
    process.exit(1);
  }
}

const tunnel = spawn(
  cloudflared,
  ['tunnel', '--url', ORIGIN, '--no-autoupdate'],
  { stdio: ['ignore', 'pipe', 'pipe'] },
);

let url = null;
function scan(chunk) {
  const text = chunk.toString();
  const match = text.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/);
  if (match && !url) {
    url = match[0];
    console.log('Public URL: ' + url);
    console.log('Send Ctrl+C to stop the tunnel' + (preview ? ' and preview server.' : '.'));
    if (process.argv.includes('--worker') || process.env.KOTOBA_UPDATE_WORKER === '1') {
      console.log('Pointing the Cloudflare Worker /anki route at this tunnel ...');
      const tomlPath = new URL('../wrangler.toml', import.meta.url);
      try {
        const toml = readFileSync(tomlPath, 'utf8');
        const updated = toml.replace(/^ANKI_UPSTREAM\s*=\s*".*"$/m, `ANKI_UPSTREAM = "${url}"`);
        if (updated === toml && !toml.includes(url)) throw new Error('ANKI_UPSTREAM line not found in wrangler.toml');
        writeFileSync(tomlPath, updated);
      } catch (error) {
        console.error('Could not update wrangler.toml: ' + error.message);
      }
      const result = spawnSync(
        process.platform === 'win32' ? 'npm.cmd' : 'npm',
        ['run', 'deploy'],
        { stdio: 'inherit', shell: true },
      );
      if (result.status !== 0) {
        console.error('Worker update failed. Deploy manually: npx wrangler deploy --var ANKI_UPSTREAM:' + url);
      }
    }
  }
}

tunnel.stdout.on('data', scan);
tunnel.stderr.on('data', scan);
tunnel.on('error', (error) => {
  console.error('Could not start cloudflared: ' + error.message);
  if (preview) preview.kill();
  process.exit(1);
});
tunnel.on('exit', (code) => {
  if (preview) preview.kill();
  process.exit(code ?? 0);
});

function shutdown() {
  tunnel.kill();
  if (preview) preview.kill();
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
