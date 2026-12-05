-- Staff notice cleanup (V4.0).
-- One system notice written for staff was delivered to every account. This
-- removes the member copies and leaves the staff copies, the intended readers.
-- Only that one notice: title "تنبيه" and the meeting body. Nothing else is touched.
-- Rollback: docs/rollback/20261270000001_staff_notice_cleanup.sql (documented as
-- irreversible: deleted notifications are not recreated).

DELETE FROM "Notification" n
USING "User" u
WHERE u."id" = n."userId"
  AND n."title" = 'تنبيه'
  AND n."body" LIKE '📢 إعلان بدء الاجتماع الرسمي%'
  AND u."role" = 'USER'
  AND u."isRoot" = false;
