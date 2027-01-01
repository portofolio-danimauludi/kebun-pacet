const assert = require('node:assert/strict');
const express = require('express');
const http = require('node:http');
const createCsrfOriginGuard = require('../server/csrf-origin');

const railwayOrigin = 'https://kebun-pacet-production.up.railway.app';
const railwayHeaders = {
  host: 'internal-service.railway',
  'x-forwarded-proto': 'https',
  'x-forwarded-host': 'kebun-pacet-production.up.railway.app'
};

async function startGuard(baseUrl) {
  const app = express();
  app.set('trust proxy', 1);
  app.post('/api/admin/login', createCsrfOriginGuard(baseUrl), (_req, res) => res.sendStatus(204));
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve, reject) => server.once('listening', resolve).once('error', reject));
  return server;
}

function post(server, headers = {}) {
  return new Promise((resolve, reject) => {
    const request = http.request({
      hostname: '127.0.0.1',
      port: server.address().port,
      path: '/api/admin/login',
      method: 'POST',
      headers: { ...railwayHeaders, ...headers }
    }, (response) => {
      let body = '';
      response.setEncoding('utf8');
      response.on('data', (chunk) => { body += chunk; });
      response.on('end', () => resolve({ status: response.statusCode, body }));
    });
    request.on('error', reject);
    request.end();
  });
}

async function run() {
  const warnings = [];
  const originalWarn = console.warn;
  console.warn = (...args) => warnings.push(args.join(' '));
  try {
    const withBaseUrl = await startGuard('https://configured.example.test/admin');
    try {
      assert.equal((await post(withBaseUrl, { origin: railwayOrigin })).status, 204);
      assert.equal((await post(withBaseUrl, { origin: 'https://CONFIGURED.example.test:443/' })).status, 204);
      assert.equal((await post(withBaseUrl, { referer: `${railwayOrigin}/admin` })).status, 204);
      assert.equal((await post(withBaseUrl, { origin: 'https://attacker.example' })).status, 403);
      assert.equal((await post(withBaseUrl)).status, 403);
    } finally {
      await new Promise((resolve) => withBaseUrl.close(resolve));
    }

    const withoutBaseUrl = await startGuard(undefined);
    try {
      assert.equal((await post(withoutBaseUrl, { origin: railwayOrigin })).status, 204);
      assert.equal((await post(withoutBaseUrl, { origin: 'https://attacker.example' })).status, 403);
      assert.equal((await post(withoutBaseUrl)).status, 403);
    } finally {
      await new Promise((resolve) => withoutBaseUrl.close(resolve));
    }

    const rejection = warnings.find((message) => message.includes('origin_not_allowed'));
    assert.ok(rejection.includes(railwayOrigin));
    assert.ok(rejection.includes('https://configured.example.test'));
    assert.ok(rejection.includes('origin="https://attacker.example"'));
    assert.ok(rejection.includes('"request":"https"'));
    assert.ok(rejection.includes('"forwarded":"https"'));
    assert.ok(rejection.includes('reason=origin_not_allowed'));
    console.log('CSRF Railway proxy tests passed (with/without BASE_URL, foreign/missing origins rejected).');
    console.log(rejection);
  } finally {
    console.warn = originalWarn;
  }
}

run().catch((error) => {
  console.error(`CSRF tests failed: ${error.message}`);
  process.exitCode = 1;
});
