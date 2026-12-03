-- Presence heartbeat on User + per-staff working-hours table.
ALTER TABLE "User" ADD COLUMN "lastActiveAt" TIMESTAMP(3);

CREATE TABLE "StaffShift" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "days" INTEGER[] NOT NULL DEFAULT ARRAY[0,1,2,3,4,5,6],
    "startMin" INTEGER NOT NULL DEFAULT 0,
    "endMin" INTEGER NOT NULL DEFAULT 1439,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StaffShift_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "StaffShift_userId_key" ON "StaffShift"("userId");

ALTER TABLE "StaffShift" ADD CONSTRAINT "StaffShift_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
