import { getBusiness } from "../services.js";
import {
  getProfile,
  updateProfile,
  getSettings,
  updatePreferences,
  listSessions,
  revokeOtherSessions,
} from "../services/settingsService.js";

// Profile, application settings (theme, language, formats), and sessions for the signed-in user.
export function registerSettingsRoutes(router) {
  router.add("GET", "/v1/profile", ({ db, session }) => {
    const business = session.business_id ? getBusiness(db, session.business_id) : null;
    return { body: getProfile(db, session, business) };
  });

  router.add("PATCH", "/v1/profile", ({ db, body, session, ip }) => {
    const business = session.business_id ? getBusiness(db, session.business_id) : null;
    return { body: updateProfile(db, session, body, { business, ip }) };
  });

  router.add("GET", "/v1/settings", ({ db, session }) => {
    const business = session.business_id ? getBusiness(db, session.business_id) : null;
    return { body: getSettings(db, session, business) };
  });

  router.add("PATCH", "/v1/settings", ({ db, body, session, ip }) => {
    const business = session.business_id ? getBusiness(db, session.business_id) : null;
    return { body: updatePreferences(db, session, body, { business, ip }) };
  });

  router.add("GET", "/v1/auth/sessions", ({ db, session }) => ({ body: listSessions(db, session) }));

  router.add("POST", "/v1/auth/sessions/revoke-others", ({ db, session, ip }) => {
    const business = session.business_id ? getBusiness(db, session.business_id) : null;
    return { body: revokeOtherSessions(db, session, { business, ip }) };
  });
}
