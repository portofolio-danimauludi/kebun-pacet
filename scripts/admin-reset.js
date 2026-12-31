const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const readline = require('node:readline');
const { Writable } = require('node:stream');
const dotenv = require('dotenv');

const root = path.resolve(__dirname, '..');
const envPath = path.join(root, '.env');
const silentOutput = new Writable({
  write(_chunk, _encoding, callback) {
    callback();
  }
});

function readHidden(rl, prompt) {
  process.stderr.write(prompt);
  return new Promise((resolve, reject) => {
    const onInterrupt = () => {
      rl.off('SIGINT', onInterrupt);
      reject(new Error('Reset dibatalkan.'));
    };
    rl.once('SIGINT', onInterrupt);
    rl.question('', (answer) => {
      rl.off('SIGINT', onInterrupt);
      process.stderr.write('\n');
      resolve(answer);
    });
  });
}

function serializePassword(password) {
  const candidates = [
    password,
    ...["'", '"', '`']
      .filter((quote) => !password.includes(quote))
      .map((quote) => `${quote}${password}${quote}`)
  ];
  const serialized = candidates.find((candidate) => (
    dotenv.parse(Buffer.from(`ADMIN_PASSWORD=${candidate}`)).ADMIN_PASSWORD === password
  ));
  if (serialized === undefined) {
    throw new Error('Pilih kata sandi satu baris yang dapat disimpan di .env.');
  }
  return serialized;
}

async function main() {
  if (process.env.ADMIN_PASSWORD !== undefined) {
    throw new Error('ADMIN_PASSWORD ditentukan di lingkungan proses; hapus override itu sebelum reset.');
  }
  if (!process.stdin.isTTY || typeof process.stdin.setRawMode !== 'function') {
    throw new Error('Jalankan perintah ini dari terminal interaktif.');
  }

  const rl = readline.createInterface({
    input: process.stdin,
    output: silentOutput,
    terminal: true
  });
  try {
    const password = await readHidden(rl, 'Kata sandi admin baru (minimal 16 karakter): ');
    const confirmation = await readHidden(rl, 'Ulangi kata sandi admin baru: ');
    if (password !== confirmation) throw new Error('Konfirmasi kata sandi tidak cocok.');
    if (password.length < 16 || password.startsWith('GANTI')) {
      throw new Error('Gunakan kata sandi unik minimal 16 karakter.');
    }

    const serialized = serializePassword(password);
    const original = fs.existsSync(envPath) ? fs.readFileSync(envPath, 'utf8') : '';
    const assignment = /^[\t ]*(?:export[\t ]+)?ADMIN_PASSWORD[\t ]*=.*$/gm;
    const hasAssignment = /^[\t ]*(?:export[\t ]+)?ADMIN_PASSWORD[\t ]*=/.test(original);
    let updated = original.replace(assignment, () => `ADMIN_PASSWORD=${serialized}`);
    if (!hasAssignment) {
      if (updated && !updated.endsWith('\n')) updated += '\n';
      updated += `ADMIN_PASSWORD=${serialized}\n`;
    }
    if (dotenv.parse(Buffer.from(updated)).ADMIN_PASSWORD !== password) {
      throw new Error('Kata sandi tidak dapat disimpan dengan aman di .env.');
    }

    const temporaryPath = path.join(root, `.env.${process.pid}.${crypto.randomUUID()}.tmp`);
    try {
      fs.writeFileSync(temporaryPath, updated, { encoding: 'utf8', flag: 'wx', mode: 0o600 });
      fs.renameSync(temporaryPath, envPath);
    } finally {
      if (fs.existsSync(temporaryPath)) fs.unlinkSync(temporaryPath);
    }
    fs.chmodSync(envPath, 0o600);
    console.log('ADMIN_PASSWORD diperbarui di .env. Mulai ulang server agar perubahan berlaku.');
  } finally {
    rl.close();
  }
}

main().catch((error) => {
  console.error(`[admin:reset] ${error.message}`);
  process.exitCode = 1;
});
