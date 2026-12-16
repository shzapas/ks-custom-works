# Commercial release gate

Only anonymous menu selections and a random reference are accepted at /api/booking. Contact records and administrator credentials remain prohibited. The legacy appointments and admin routes stay disabled.

## Hosting decision
Use an existing always-on computer or server physically located in Russia, with operator permission, SQLite on local disk, encrypted local backups in Russia, and a domestic HTTPS endpoint. This avoids software subscription charges, but electricity, connectivity, domain and hardware may cost money. No verified perpetual free commercial Russian managed database is currently selected. Do not purchase or provision anything automatically.

## Before accepting real records
- Implement and test a domestic runtime adapter for the existing database and scheduled queue; the Cloudflare D1 binding is not itself a domestic SQLite deployment.
- Confirm hosting location, backup location, operator identity, applicable consent and privacy notice, retention/deletion procedures, access control, and applicable notification obligations under Russian personal-data law.
- Keep Telegram notifications limited to an opaque appointment identifier; review any cross-border processing separately.
- Serve the booking form and admin panel from the domestic HTTPS origin. Do not send real admin tokens to the public preview.
- Set strong unique admin credentials through server environment only, add rate limiting, audit access without recording credentials or customer payloads, and verify recovery from backup.
- Run end-to-end synthetic tests on the domestic deployment before enabling ACCEPT_LEADS and ADMIN_ENABLED.
- Require explicit operator approval before enabling collection.

Until these conditions are met, release status is safe preview, not commercial production.
