import { existsSync, mkdirSync, readFileSync, writeFileSync, unlinkSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { parseEnv } from 'node:util';
import { createRequire } from 'node:module';
import { resolve, delimiter } from 'node:path';

import { fileURLToPath } from 'node:url';
process.chdir(fileURLToPath(new URL('../', import.meta.url)));
const win = process.platform === 'win32';
const run = (cmd, ...args) => execFileSync(cmd, args, { stdio: 'inherit' });
const npm = (...args) => win ? run('cmd.exe', '/d', '/c', 'npm.cmd', ...args) : run('npm', ...args);
const pnpm = (...args) => run(process.execPath, '.local/tools/node_modules/pnpm/bin/pnpm.cjs', ...args);
const secret = () => randomBytes(32).toString('hex');
const read = file => readFileSync(file, 'utf8');
const env = file => parseEnv(read(file));
const pg = '.local/pg17/node_modules/@embedded-postgres/windows-x64/native/bin';
const data = '.local/postgres';

async function setup() {
  if (!existsSync('csavargo-api/package.json') || !existsSync('csavargo-web/package.json'))
    run('git', 'submodule', 'update', '--init', '--recursive', '--', 'csavargo-api', 'csavargo-web');
  mkdirSync('.local', {recursive:true});
  if (!existsSync('.env')) writeFileSync('.env', read('.env.example').replace('change_me_local_only', secret()));
  const config = env('.env');
  if (!existsSync('csavargo-api/.env')) {
    const url = new URL(env('csavargo-api/.env.example').DATABASE_URL);
    url.password = config.POSTGRES_PASSWORD;
    url.username = config.POSTGRES_USER;
    url.port = config.POSTGRES_PORT;
    url.pathname = '/' + config.POSTGRES_DB;
    writeFileSync('csavargo-api/.env', read('csavargo-api/.env.example')
      .replace(/^DATABASE_URL=.*/m, () => 'DATABASE_URL=' + url.href)
      .replace(/^BETTER_AUTH_SECRET=.*/m, 'BETTER_AUTH_SECRET=' + secret())
      .replace('HOST=0.0.0.0', 'HOST=127.0.0.1'));
  }
  if (!existsSync('csavargo-web/.env.local')) writeFileSync('csavargo-web/.env.local', read('csavargo-web/.env.example'));
  const api = env('csavargo-api/.env');
  const db = new URL(process.env.DATABASE_URL || api.DATABASE_URL);
  if (!['localhost','127.0.0.1'].includes(db.hostname)) throw Error('Setup only supports a local database.');
  if (!existsSync('.local/tools/node_modules/pnpm/bin/pnpm.cjs'))
    npm('install','--prefix','.local/tools','--no-audit','--no-fund','pnpm@10.34.10');
  process.env.PATH = resolve('.local/tools/node_modules/.bin') + delimiter + process.env.PATH;
  for (const dir of ['.', 'csavargo-api', 'csavargo-web']) pnpm('--dir',dir,'install','--frozen-lockfile');
  pnpm('--dir','csavargo-api','db:generate');
  const marker = data + '/PG_VERSION';
  const native = win && process.arch === 'x64' && (existsSync(marker) || !hasDocker());
  if (native) {
    if (!existsSync(pg + '/initdb.exe') && (!existsSync(marker) || read(marker).trim() === '17'))
      npm('install','--prefix','.local/pg17','--ignore-scripts','--no-audit','--no-fund','@embedded-postgres/windows-x64@17.12.0-beta.19');
    if (!existsSync('.local/mail/node_modules/maildev/bin/maildev'))
      npm('install','--prefix','.local/mail','--ignore-scripts','--no-audit','--no-fund','maildev@2.2.1');
    if (!existsSync(marker)) {
      const file = '.local/' + secret();
      writeFileSync(file, decodeURIComponent(db.password), {flag:'wx'});
      try {
        run(pg + '/initdb.exe','-D',data,'-U',decodeURIComponent(db.username),'--pwfile='+file,'--auth=scram-sha-256','--encoding=UTF8','--locale=C');
      } finally { unlinkSync(file); }
    }
  }
  pnpm('dev:services');
  if (native && db.pathname === '/csavargo') {
    const {Client} = createRequire(resolve('csavargo-api/package.json'))('pg');
    db.pathname = '/postgres';
    const client = new Client({connectionString:db.href});
    await client.connect();
    try {
      if (!(await client.query("SELECT 1 FROM pg_database WHERE datname='csavargo'")).rowCount)
        await client.query('CREATE DATABASE csavargo');
    } finally { await client.end(); }
  }
  pnpm('--dir','csavargo-api','db:deploy');
  console.log('Setup complete. Start the Run backend + frontend task.');
}
function hasDocker() {
  try { execFileSync('docker',['compose','version'],{stdio:'ignore'}); return true; }
  catch { return false; }
}
setup().catch(error => { console.error(error.message); process.exitCode = 1; });

