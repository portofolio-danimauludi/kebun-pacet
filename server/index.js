const credentialNames = ['ADMIN_USERNAME', 'ADMIN_PASSWORD'];
const inheritedCredentials = Object.fromEntries(
  credentialNames.map((name) => [name, process.env[name]])
);
const dotenvResult = require('dotenv').config();
process.umask(0o077);
const os = require('node:os');
const app = require('./app');
const port = Number(process.env.PORT) || 3000;
const host = process.env.HOST || '0.0.0.0';

function logAdminConfig() {
  for (const name of credentialNames) {
    const configuredValue = process.env[name];
    const usesDefault = name === 'ADMIN_USERNAME' && !configuredValue;
    const value = usesDefault ? 'pengelola' : configuredValue || '';
    const source = usesDefault
      ? 'bawaan'
      : inheritedCredentials[name] !== undefined
        ? 'process.env'
        : dotenvResult.parsed?.[name] !== undefined
          ? '.env'
          : 'bawaan';
    console.log(`[admin-config] ${name}: ${value ? 'terisi' : 'kosong'}, panjang=${value ? [...value].length : 0}, sumber=${source}`);
  }
}

const server = app.listen(port, host, () => {
  const address = server.address();
  const actualPort = typeof address === 'object' && address ? address.port : port;
  console.log(`SasanaHinggil berjalan di http://localhost:${actualPort}`);
  logAdminConfig();
  if (host === '0.0.0.0' || host === '::') {
    const addresses = Object.values(os.networkInterfaces())
      .flatMap((interfaces) => interfaces || [])
      .filter((item) => item.family === 'IPv4' && !item.internal)
      .map((item) => `http://${item.address}:${actualPort}`);
    for (const url of addresses) console.log(`Akses jaringan lokal: ${url}`);
  }
});