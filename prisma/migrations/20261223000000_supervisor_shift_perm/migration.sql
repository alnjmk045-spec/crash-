-- Backfill: existing management supervisor accounts receive the staff.shifts
-- permission (owner decision 2026-12-03). New accounts get it from DEPARTMENTS.
UPDATE "StaffMember"
SET permissions = array_append(permissions, 'staff.shifts')
WHERE department = 'management_supervisor'
  AND NOT ('staff.shifts' = ANY(permissions));
