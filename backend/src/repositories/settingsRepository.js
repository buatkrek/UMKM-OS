// Data access for user profile, user preferences and sessions.

export function findUserById(db, userId) {
  return db
    .prepare("SELECT id, name, phone, email, avatar, status, last_login_at, created_at, updated_at FROM users WHERE id = ?")
    .get(userId);
}

export function findMembership(db, userId, businessId) {
  if (!businessId) return null;
  return db
    .prepare("SELECT m.role, m.created_at AS member_since, b.* FROM business_members m JOIN businesses b ON b.id = m.business_id WHERE m.user_id = ? AND m.business_id = ?")
    .get(userId, businessId);
}

export function updateUserProfile(db, userId, { name, email, avatar }, now) {
  db.prepare("UPDATE users SET name = ?, email = ?, avatar = ?, updated_at = ? WHERE id = ?").run(name, email, avatar, now, userId);
}

export function findPreferences(db, userId) {
  return db.prepare("SELECT theme, language, date_format, number_format, default_period, updated_at FROM user_settings WHERE user_id = ?").get(userId) || null;
}

export function insertDefaultPreferences(db, userId, now) {
  db.prepare("INSERT OR IGNORE INTO user_settings (user_id, updated_at) VALUES (?, ?)").run(userId, now);
}

export function savePreferences(db, userId, prefs, now) {
  db.prepare(
    `INSERT INTO user_settings (user_id, theme, language, date_format, number_format, default_period, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(user_id) DO UPDATE SET
       theme = excluded.theme,
       language = excluded.language,
       date_format = excluded.date_format,
       number_format = excluded.number_format,
       default_period = excluded.default_period,
       updated_at = excluded.updated_at`
  ).run(userId, prefs.theme, prefs.language, prefs.date_format, prefs.number_format, prefs.default_period, now);
}

export function listUserSessions(db, userId, limit = 50) {
  return db
    .prepare("SELECT id, business_id, role, created_at, expires_at, revoked_at FROM sessions WHERE user_id = ? ORDER BY created_at DESC LIMIT ?")
    .all(userId, limit);
}

export function countActiveSessions(db, userId, now) {
  const r = db.prepare("SELECT COUNT(*) AS n FROM sessions WHERE user_id = ? AND revoked_at IS NULL AND expires_at > ?").get(userId, now);
  return Number(r.n);
}

export function revokeOtherSessions(db, userId, currentSessionId, now) {
  const r = db.prepare("UPDATE sessions SET revoked_at = ? WHERE user_id = ? AND id != ? AND revoked_at IS NULL").run(now, userId, currentSessionId);
  return Number(r.changes);
}
