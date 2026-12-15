# DATA PRIVACY

**Status:** v0.1. Not legal advice. Confirm with local counsel under Indonesia's UU PDP (UU No. 27/2022).

## Data we collect in v0.1

| Data | Why | Where stored |
|---|---|---|
| Name, phone number, PIN (hashed) | Login and account identity | `users` |
| Business name, address, phone, timezone | Receipts, reports, business day | `businesses` |
| Sales, expenses, products, recipes, stock, closings | The product's purpose | business tables |
| IP address and actor on sensitive actions | Security audit | `audit_logs` |

We do **not** collect location, contacts, camera, or analytics in v0.1. No third-party requests are made from the app or server.

## Current controls

- Minimal data: only fields needed by a feature. Optional fields (address, business phone, notes) can be left empty.
- Access limited to members of the same business; owner and cashier have different rights.
- Owners can export sales, expenses, and product data as CSV.
- No data is sold or shared. No external AI or OCR provider is connected.
- Clearing a business's data is not yet a self-service feature. A deletion request needs a manual database procedure (see BACKUP_AND_RECOVERY.md) by the operator after identity verification.

## Gaps to close before public launch

1. Written privacy notice in Indonesian, shown at sign-up, with consent record (a `consents` table is planned, not built).
2. Account and business deletion flow.
3. Data retention and backup expiry rules.
4. Consent and data-processing terms for any external provider (OTP, OCR, LLM, payments).
5. Access log for support staff (no admin/support role exists yet).
6. A named person responsible for data protection.

## Principles for future AI and OCR

- Send only what is needed. Prefer sending aggregated facts, not raw transaction rows.
- Tell the user in plain language what leaves the device/server and let them turn the feature off.
- Never use one business's data for another business or for model training.
- Records with consent in `consents` before sharing, including Business Passport.
