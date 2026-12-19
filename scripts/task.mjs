import { existsSync } from 'node:fs';
import { delimiter } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const modules = fileURLToPath(new URL('../.local/tools/node_modules/', import.meta.url));
const cli = modules + 'pnpm/bin/pnpm.cjs';
const args = process.argv.slice(2);
const local = existsSync(cli);
if (local) process.env.PATH = modules + '.bin' + delimiter + process.env.PATH;
const win = process.platform === 'win32';
const result = local
  ? spawnSync(process.execPath, [cli, ...args], {stdio:'inherit'})
  : spawnSync(win ? 'cmd.exe' : 'pnpm', win ? ['/d','/c','pnpm.cmd', ...args] : args, {stdio:'inherit'});
if (result.status !== 0 && !local) console.error('First run the Setup project task.');
process.exitCode = result.status ?? 1;

