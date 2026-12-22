require('dotenv').config();
process.umask(0o077);
const os = require('node:os');
const app = require('./app');
const port = Number(process.env.PORT) || 3000;
const host = process.env.HOST || '0.0.0.0';
const server = app.listen(port, host, () => {
  const address = server.address();
  const actualPort = typeof address === 'object' && address ? address.port : port;
  console.log(`SasanaHinggil berjalan di http://localhost:${actualPort}`);
  if (host === '0.0.0.0' || host === '::') {
    const addresses = Object.values(os.networkInterfaces())
      .flatMap((interfaces) => interfaces || [])
      .filter((item) => item.family === 'IPv4' && !item.internal)
      .map((item) => `http://${item.address}:${actualPort}`);
    for (const url of addresses) console.log(`Akses jaringan lokal: ${url}`);
  }
});