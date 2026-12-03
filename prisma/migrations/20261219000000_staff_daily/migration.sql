-- Staff daily reports (the reporting chain: staff -> supervisor -> owner)
CREATE TABLE "StaffReport" (
    "id" TEXT NOT NULL,
    "authorId" TEXT NOT NULL,
    "department" TEXT NOT NULL,
    "dateKey" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "issues" TEXT,
    "needs" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StaffReport_pkey" PRIMARY KEY ("id")
);

-- Staff attendance (HR/supervisor visibility)
CREATE TABLE "StaffAttendance" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "dateKey" TEXT NOT NULL,
    "checkInAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "checkOutAt" TIMESTAMP(3),

    CONSTRAINT "StaffAttendance_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "StaffReport_authorId_dateKey_key" ON "StaffReport"("authorId", "dateKey");
CREATE INDEX "StaffReport_dateKey_idx" ON "StaffReport"("dateKey");
CREATE INDEX "StaffReport_department_dateKey_idx" ON "StaffReport"("department", "dateKey");
CREATE UNIQUE INDEX "StaffAttendance_userId_dateKey_key" ON "StaffAttendance"("userId", "dateKey");
CREATE INDEX "StaffAttendance_dateKey_idx" ON "StaffAttendance"("dateKey");

ALTER TABLE "StaffReport" ADD CONSTRAINT "StaffReport_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "StaffAttendance" ADD CONSTRAINT "StaffAttendance_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Backfill: every active staff member can file daily reports / check in;
-- oversight departments can view everyone's reports and roster.
UPDATE "StaffMember" SET permissions = array_append(permissions, 'staff.daily')
WHERE active = true AND NOT ('staff.daily' = ANY(permissions));
UPDATE "StaffMember" SET permissions = array_append(permissions, 'staff.daily.read')
WHERE department IN ('hr_manager', 'management_supervisor', 'administrator')
  AND NOT ('staff.daily.read' = ANY(permissions));
