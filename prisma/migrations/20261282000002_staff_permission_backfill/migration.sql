-- Staff rows store the permission list captured when the person was added, so a
-- department that gained a permission later leaves its people behind. This
-- backfill adds only what the department lists today and the row is missing. It
-- never removes a permission someone already has.
--
-- Rows this touches today (five):
--   staff_content_review   content_review        + community.moderate
--   esraa                  customer_support      + help.manage
--   staff_customer_support customer_support      + help.manage
--   support                customer_support      + help.manage
--   staff_user_management  management_supervisor + audit.read, + staff.shifts
--
-- Rollback:
--   UPDATE "StaffMember" SET permissions = array_remove(permissions, 'community.moderate')
--     WHERE "userId" IN (SELECT id FROM "User" WHERE username = 'staff_content_review');
--   UPDATE "StaffMember" SET permissions = array_remove(permissions, 'help.manage')
--     WHERE "userId" IN (SELECT id FROM "User" WHERE username IN ('esraa', 'support', 'staff_customer_support'));
--   UPDATE "StaffMember" SET permissions = array_remove(permissions, 'audit.read')
--     WHERE "userId" IN (SELECT id FROM "User" WHERE username = 'staff_user_management');
--   UPDATE "StaffMember" SET permissions = array_remove(permissions, 'staff.shifts')
--     WHERE "userId" IN (SELECT id FROM "User" WHERE username = 'staff_user_management');

UPDATE "StaffMember"
SET permissions = array_append(permissions, 'community.moderate')
WHERE department = 'content_review' AND active AND NOT ('community.moderate' = ANY(permissions));

UPDATE "StaffMember"
SET permissions = array_append(permissions, 'help.manage')
WHERE department = 'customer_support' AND active AND NOT ('help.manage' = ANY(permissions));

UPDATE "StaffMember"
SET permissions = array_append(permissions, 'audit.read')
WHERE department = 'management_supervisor' AND active AND NOT ('audit.read' = ANY(permissions));

UPDATE "StaffMember"
SET permissions = array_append(permissions, 'staff.shifts')
WHERE department = 'management_supervisor' AND active AND NOT ('staff.shifts' = ANY(permissions));
