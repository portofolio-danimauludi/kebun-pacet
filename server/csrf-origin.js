function normalizeOrigin(value) {
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) ? url.origin : null;
  } catch {
    return null;
  }
}

function firstForwardedValue(value) {
  return value?.split(',')[0].trim() || null;
}

function createCsrfOriginGuard(baseUrl) {
  const configuredBaseUrl = typeof baseUrl === 'string' ? baseUrl.trim() : '';
  const baseOrigin = configuredBaseUrl ? normalizeOrigin(configuredBaseUrl) : null;
  if (configuredBaseUrl && !baseOrigin) {
    throw new Error('BASE_URL harus berupa URL absolut dengan protokol HTTP atau HTTPS.');
  }

  return function csrfOriginGuard(req, res, next) {
    const receivedOrigin = req.get('origin');
    const referer = req.get('referer');
    const suppliedOrigin = receivedOrigin ?? referer;
    const normalizedOrigin = suppliedOrigin ? normalizeOrigin(suppliedOrigin) : null;
    const trustProxy = req.app.get('trust proxy fn');
    const trustedProxy = trustProxy(req.socket.remoteAddress, 0);
    const forwardedHost = trustedProxy ? firstForwardedValue(req.get('x-forwarded-host')) : null;
    const forwardedProtocol = trustedProxy
      ? firstForwardedValue(req.get('x-forwarded-proto'))?.toLowerCase() || null
      : null;
    const requestHost = forwardedHost || req.get('host');
    const requestProtocol = String(req.protocol || 'http').toLowerCase();
    const secureRequest = Boolean(req.secure || forwardedProtocol === 'https');
    const protocols = new Set([requestProtocol]);
    if (secureRequest) protocols.add('https');

    const requestOrigins = requestHost
      ? [...protocols]
        .map((protocol) => normalizeOrigin(`${protocol}://${requestHost}`))
        .filter(Boolean)
      : [];
    const allowedOrigins = [...new Set([baseOrigin, ...requestOrigins].filter(Boolean))];
    const reason = !suppliedOrigin
      ? 'origin_and_referer_missing'
      : !normalizedOrigin
        ? 'invalid_origin'
        : !allowedOrigins.includes(normalizedOrigin)
          ? 'origin_not_allowed'
          : null;

    if (reason) {
      console.warn(
        `[csrf] rejected origin=${JSON.stringify(receivedOrigin ?? '(missing)')} allowedOrigins=${JSON.stringify(allowedOrigins)} protocol=${JSON.stringify({ request: requestProtocol, forwarded: forwardedProtocol, secure: secureRequest })} reason=${reason}`
      );
      return res.status(403).json({ error: 'Permintaan lintas situs ditolak.' });
    }

    next();
  };
}

module.exports = createCsrfOriginGuard;
