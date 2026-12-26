// Serve kuromoji's dictionary files with the app so Kuroshiro can build furigana in the browser.
// Files keep their gzip bytes but carry a .bin suffix: dev/preview servers add
// Content-Encoding: gzip to *.gz URLs, which makes the browser decode them once
// and kuromoji's own gunzip fail with "invalid file signature".
import { cp, mkdir, readdir, rm, stat } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const source = join(root, 'node_modules', 'kuromoji', 'dict');
const target = join(root, 'public', 'kuromoji-dict');

try {
  const entries = await readdir(source);
  await rm(target, { recursive: true, force: true });
  await mkdir(target, { recursive: true });
  let bytes = 0;
  let count = 0;
  for (const entry of entries) {
    if (!entry.endsWith('.dat.gz')) continue;
    const from = join(source, entry);
    const to = join(target, `${entry}.bin`);
    await cp(from, to);
    bytes += (await stat(from)).size;
    count += 1;
  }
  console.log(`kuromoji dict ready: ${count} entries, ${(bytes / 1024 / 1024).toFixed(1)} MB -> public/kuromoji-dict`);
} catch (error) {
  console.warn('kuromoji dictionary copy skipped:', error instanceof Error ? error.message : error);
}
