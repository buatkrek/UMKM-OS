import { forbidden, unauthorized } from "../errors.js";
import { hashToken } from "../lib/crypto.js";
import { nowIso } from "../lib/dates.js";

// Opaque bearer token authentication. Tokens are stored only as SHA-256 hashes.
export function createAuthenticator(db) {
  return function authenticate(req, roleRequired) {
    const header = req.headers.authorization || "";
    const match = /^Bearer\s+([A-Za-z0-9_-]+)$/.exec(header);
    if (!match) throw unauthorized();
    const tokenHash = hashToken(match[1]);
    const session = db
      .prepare(
        "SELECT s.id, s.user_id, s.business_id, s.role, s.expires_at, s.revoked_at, s.created_at, u.name AS user_name, u.status AS user_status FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ?"
      )
      .get(tokenHash);
    if (!session || session.revoked_at || session.user_status !== "active") throw unauthorized();
    if (session.expires_at < nowIso()) throw unauthorized();
    if (roleRequired && !roleRequired.includes(session.role)) throw forbidden();
    return session;
  };
}
