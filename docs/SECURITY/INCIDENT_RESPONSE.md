# INCIDENT RESPONSE

**Status:** v0.1 draft. Keep short and usable.

## What counts as an incident

- Suspected unauthorized access to business data or an account.
- A leaked secret, token, or database file.
- Data loss or corruption.
- Wrong money numbers caused by a bug (financial incident).
- Extended downtime during business hours.

## First 30 minutes

1. **Stop the harm.** If the server is compromised: stop the process, block the port, or take the service offline. Keep the database file and logs for analysis (do not overwrite).
2. **Record time, what you saw, who noticed.** Open a private incident note.
3. **Revoke access.** In the database: `UPDATE sessions SET revoked_at = <now> WHERE ...` (all sessions, or per user). Change any exposed provider keys or environment secrets immediately.
4. **Do not delete evidence.** Do not push fixes that rewrite logs.

## Investigation

- Check `audit_logs` for the business and time window (logins, voids, changes, exports).
- Check server stderr logs for errors.
- Check Git history if a secret may have leaked. If so: rotate the secret first; do not rewrite history without owner approval.

## Fix and verify

- Patch the cause, add a test that would have caught it, run `npm test`.
- Re-check the affected records against the ledger (movements, transactions).
- If financial records are wrong: correct with new records (void + re-entry), never by silent edits.

## Notify

- The business owner(s) affected, in plain Indonesian, with what happened, what data was involved, and what they should do.
- If personal data was breached, consult counsel on obligations under UU PDP. Keep a written record of the decision.

## After

- Update `THREAT_MODEL.md` and `SECURITY_CHECKLIST.md`.
- Write a short post-incident note in `PROJECT_DECISION_LOG.md`.
- Restore any service from a verified backup if needed (see BACKUP_AND_RECOVERY.md).

## Contacts

No on-call rotation exists yet. The repository owner is the contact until a team exists.
