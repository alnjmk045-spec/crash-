# Admin 2FA

All staff, admin and root accounts must have 2FA enabled (enroll at /account/security).
Without it, admin APIs return 403 ADMIN_2FA_REQUIRED and the admin panel shows an enable-2FA screen.

Emergency switch: set env `ADMIN_2FA_REQUIRED=false` in Vercel (all projects serving the site) and redeploy to turn the requirement off.
Remove the variable (or set `true`) to enforce again.

Roles (staff departments): administrator, hr_manager, technical_support, plus the existing ones (see src/lib/rbac.ts).
