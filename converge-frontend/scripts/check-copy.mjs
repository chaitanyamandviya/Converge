import { readdir, readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const roots = ['src/app', 'src/index.html', 'public'];
const extensions = new Set(['.html', '.ts', '.css', '.svg', '.json', '.txt', '.webmanifest']);
const excluded = new Set(['src/app/utils/caption-language-safety.ts']);

const blocked = [
  'fuck(?:ing|ed|er|ers|s)?', 'motherfuck(?:er|ers|ing)?', 'shit(?:ty|ting|s)?', 'bullshit', 'bitch(?:es)?',
  'asshole(?:s)?', 'jackass(?:es)?', 'bastard(?:s)?', 'cunt(?:s)?', 'dick(?:head|heads|s)?', 'douchebag(?:s)?',
  'piss(?:ed|ing)?', 'prick(?:s)?', 'slut(?:s)?', 'whore(?:s)?', 'twat(?:s)?', 'damn(?:ed)?', 'crap'
];
const profanityPattern = new RegExp(`(?<![\\p{L}\\p{N}_])(?:${blocked.join('|')})(?![\\p{L}\\p{N}_])`, 'iu');
const files = [];

async function collect(entry) {
  const absolute = path.join(root, entry);
  try {
    const info = await stat(absolute);
    if (info.isDirectory()) {
      for (const child of await readdir(absolute)) await collect(path.join(entry, child));
    } else if (extensions.has(path.extname(entry).toLowerCase()) && !excluded.has(entry.replaceAll('\\', '/'))) {
      files.push(entry);
    }
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
}

for (const entry of roots) await collect(entry);
const findings = [];
for (const file of files) {
  const content = await readFile(path.join(root, file), 'utf8');
  const lines = content.split(/\r?\n/);
  lines.forEach((line, index) => {
    if (profanityPattern.test(line.normalize('NFKC'))) findings.push(`${file}:${index + 1}`);
  });
}

if (findings.length) {
  console.error(`Copy check failed: potential profanity found in ${findings.length} source line(s):`);
  for (const finding of findings) console.error(`  ${finding}`);
  process.exitCode = 1;
} else {
  console.log(`Copy check passed (${files.length} files scanned).`);
}
