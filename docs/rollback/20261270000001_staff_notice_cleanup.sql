-- Rollback for 20261270000001_staff_notice_cleanup.
--
-- This migration deletes notification rows that should never have been created
-- for members. A rollback cannot honestly restore them: the content is a staff
-- notice and recreating it for members would reintroduce the defect. This file
-- is therefore a no-op on purpose. The schema rollback for the audience field
-- lives in 20261270000000_autopilot_audience.sql.
SELECT 1;
