/**
 * One command to bring a BexSign server up to date after a deploy (server/scripts/deploy-live.js).
 *
 *   cd server
 *   npm run deploy:live
 *
 * It does three things, in order, and stops at the first that fails:
 *
 *   1. Checks server/.env holds everything this release needs, and prints the settings that decide how the
 *      server behaves (which database, where documents are stored, which sign-in, which mail server). Values
 *      that are secret are never printed - only whether they are set.
 *   2. Runs the database migrations (the same work as `npm run db:migrate`): every missing table, column,
 *      index and foreign key, the versioned files in server/migrations/, then the application's own defaults
 *      (permissions, roles, general settings).
 *   3. Says what to do next, because the running API only picks up server/.env when it is restarted.
 *
 * Nothing here deletes or rewrites data: migrations only add what is missing. Run it as often as you like.
 * Pass --check to run step 1 alone and leave the database untouched.
 */
const path = require('path');
const { spawnSync } = require('child_process');

require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const CHECK_ONLY = process.argv.includes('--check');

/** Keys the server cannot start without. */
const REQUIRED = ['DB_HOST', 'DB_USER', 'DB_NAME', 'JWT_SECRET'];

/** Keys that change how the server behaves: shown so a deploy cannot go out pointing at the wrong thing. */
const SHOWN = ['NODE_ENV', 'PORT', 'DB_HOST', 'DB_NAME', 'DB_USER', 'LIVE_MODE', 'DOC_BUCKET_PROVIDER', 'AWS_BUCKET', 'CLIENT_URL', 'SMTP_HOST', 'SMTP_PORT', 'SMTP_USER', 'EMAIL_DRY_RUN'];

/** Keys whose value must never be printed. */
const SECRET = /PASS|SECRET|KEY|TOKEN/i;

const line = (label, value) => console.log(`    ${String(label).padEnd(22)}${value}`);

function describeEnvironment() {
  console.log('\n  Settings in server/.env');
  SHOWN.forEach((key) => {
    const value = process.env[key];
    if (value === undefined || value === '') return line(key, '(not set)');
    line(key, SECRET.test(key) ? '(set)' : value);
  });

  const secretsPresent = ['JWT_SECRET', 'DB_PASS', 'SMTP_PASSWORD'].filter((k) => process.env[k]);
  line('secrets set', secretsPresent.length ? secretsPresent.join(', ') : '(none)');
}

/** Things that are not fatal but are almost always a mistake on a live server. */
function warnings() {
  const out = [];
  const live = String(process.env.LIVE_MODE || '').toLowerCase() === 'true';
  const production = String(process.env.NODE_ENV || '').toLowerCase() === 'production';

  if (production && !live) {
    out.push('NODE_ENV is production but LIVE_MODE is not true: the local development sign-in box will be shown.');
  }
  if (live && String(process.env.CLIENT_URL || '').includes('localhost')) {
    out.push('LIVE_MODE is true but CLIENT_URL still points at localhost: signing links in emails will not work.');
  }
  if (String(process.env.EMAIL_DRY_RUN || '').toLowerCase() === 'true') {
    out.push('EMAIL_DRY_RUN is true: no email will actually be sent, they are written to server/email_outbox.');
  }
  if (String(process.env.DOC_BUCKET_PROVIDER || 'local').toLowerCase() === 's3' && !process.env.AWS_BUCKET) {
    out.push('DOC_BUCKET_PROVIDER is s3 but AWS_BUCKET is not set: uploads will fail.');
  }
  return out;
}

function main() {
  console.log('\n  BexSign deploy');
  console.log(`    env file            ${path.join(__dirname, '..', '.env')}`);

  describeEnvironment();

  const missing = REQUIRED.filter((key) => !process.env[key]);
  if (missing.length > 0) {
    console.error(`\n  Stopped: server/.env is missing ${missing.join(', ')}.`);
    console.error('  Copy the keys from server/.env.example, fill them in, then run this again.\n');
    process.exit(1);
  }

  const notes = warnings();
  if (notes.length > 0) {
    console.log('\n  Worth checking');
    notes.forEach((note) => console.log(`    - ${note}`));
  }

  if (CHECK_ONLY) {
    console.log('\n  --check: the database was not touched.\n');
    return;
  }

  console.log('\n  Running database migrations');
  const migrate = spawnSync(process.execPath, [path.join(__dirname, 'migrate.js')], { stdio: 'inherit' });
  if (migrate.status !== 0) {
    console.error('\n  Stopped: the migrations did not finish. Nothing after this step has run.\n');
    process.exit(migrate.status || 1);
  }

  console.log('\n  Done. Restart the API so it picks up server/.env:');
  console.log('    pm2 restart bexsign      (or: systemctl restart bexsign, or however this server runs it)\n');
}

main();
