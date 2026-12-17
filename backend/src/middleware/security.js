// Security headers and response helpers shared by the API router and the static file handler.
export const SECURITY_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "no-referrer",
  "Content-Security-Policy":
    "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
};

export function sendJson(res, status, body) {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(payload),
    "Cache-Control": "no-store",
    ...SECURITY_HEADERS,
  });
  res.end(payload);
}

export function sendBuffer(res, status, buffer, headers = {}) {
  res.writeHead(status, { "Content-Length": buffer.length, "Cache-Control": "no-store", ...SECURITY_HEADERS, ...headers });
  res.end(buffer);
}

export function sendText(res, status, text, headers = {}) {
  res.writeHead(status, { "Content-Type": "text/plain; charset=utf-8", ...SECURITY_HEADERS, ...headers });
  res.end(text);
}
