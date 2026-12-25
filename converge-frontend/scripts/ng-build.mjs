import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';

const require = createRequire(import.meta.url);
const env = { ...process.env };

// Some Windows ARM64 installations block the optional Rolldown native binding.
// Angular can still perform its regular production build without the extra chunk pass.
if (process.platform === 'win32' && process.arch === 'arm64' && env.NG_BUILD_OPTIMIZE_CHUNKS === undefined) {
  try {
    createRequire(require.resolve('@angular/build/package.json'))('rolldown');
  } catch {
    env.NG_BUILD_OPTIMIZE_CHUNKS = 'false';
    console.warn('Optional Angular chunk optimization is unavailable on this machine.');
  }
}

const result = spawnSync(process.execPath, [require.resolve('@angular/cli/bin/ng.js'), 'build', ...process.argv.slice(2)], {
  stdio: 'inherit', env
});
if (result.error) throw result.error;
process.exit(result.status ?? 1);
