-- FORTRESS STAFF — stage 2: people, work and internal chat.
--
-- Additive only: every statement creates something new. No column on an
-- existing table is touched, so a deploy of this migration cannot change the
-- behaviour of any surface that already exists.
--
-- Rollback: prisma/migrations/20261260000000_staff_stage2/rollback.sql

-- ---------------------------------------------------------------- leave requests
CREATE TABLE IF NOT EXISTS "StaffLeaveRequest" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "department" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "startDate" TEXT NOT NULL,
    "endDate" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "decidedById" TEXT,
    "decidedAt" TIMESTAMP(3),
    "decisionNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "StaffLeaveRequest_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "StaffLeaveRequest_userId_createdAt_idx" ON "StaffLeaveRequest"("userId", "createdAt");
CREATE INDEX IF NOT EXISTS "StaffLeaveRequest_status_createdAt_idx" ON "StaffLeaveRequest"("status", "createdAt");
CREATE INDEX IF NOT EXISTS "StaffLeaveRequest_department_status_idx" ON "StaffLeaveRequest"("department", "status");

-- ---------------------------------------------------------------- warnings
CREATE TABLE IF NOT EXISTS "StaffWarning" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "department" TEXT NOT NULL,
    "issuedById" TEXT NOT NULL,
    "severity" TEXT NOT NULL DEFAULT 'warning',
    "reason" TEXT NOT NULL,
    "acknowledgedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "StaffWarning_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "StaffWarning_userId_createdAt_idx" ON "StaffWarning"("userId", "createdAt");
CREATE INDEX IF NOT EXISTS "StaffWarning_department_createdAt_idx" ON "StaffWarning"("department", "createdAt");

-- ---------------------------------------------------------------- promotions
CREATE TABLE IF NOT EXISTS "StaffPromotion" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "fromTitle" TEXT NOT NULL,
    "toTitle" TEXT NOT NULL,
    "fromDepartment" TEXT NOT NULL,
    "toDepartment" TEXT NOT NULL,
    "effectiveDate" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'proposed',
    "note" TEXT,
    "approvedById" TEXT,
    "approvedAt" TIMESTAMP(3),
    "appliedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "StaffPromotion_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "StaffPromotion_userId_createdAt_idx" ON "StaffPromotion"("userId", "createdAt");
CREATE INDEX IF NOT EXISTS "StaffPromotion_status_createdAt_idx" ON "StaffPromotion"("status", "createdAt");

-- ---------------------------------------------------------------- performance reviews
CREATE TABLE IF NOT EXISTS "StaffReview" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "reviewerId" TEXT NOT NULL,
    "periodStart" TEXT NOT NULL,
    "periodEnd" TEXT NOT NULL,
    "quality" INTEGER,
    "punctuality" INTEGER,
    "teamwork" INTEGER,
    "initiative" INTEGER,
    "overall" INTEGER,
    "strengths" TEXT,
    "improvements" TEXT,
    "goals" TEXT,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "sharedAt" TIMESTAMP(3),
    "acknowledgedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "StaffReview_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "StaffReview_userId_periodStart_periodEnd_key" ON "StaffReview"("userId", "periodStart", "periodEnd");
CREATE INDEX IF NOT EXISTS "StaffReview_userId_createdAt_idx" ON "StaffReview"("userId", "createdAt");
CREATE INDEX IF NOT EXISTS "StaffReview_status_createdAt_idx" ON "StaffReview"("status", "createdAt");

-- ---------------------------------------------------------------- work history
CREATE TABLE IF NOT EXISTS "StaffWorkHistory" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "department" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "startedOn" TEXT NOT NULL,
    "endedOn" TEXT,
    "note" TEXT,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "StaffWorkHistory_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "StaffWorkHistory_userId_startedOn_idx" ON "StaffWorkHistory"("userId", "startedOn");

-- ---------------------------------------------------------------- staff tasks
CREATE TABLE IF NOT EXISTS "StaffTask" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "department" TEXT NOT NULL,
    "assigneeId" TEXT NOT NULL,
    "createdById" TEXT NOT NULL,
    "priority" TEXT NOT NULL DEFAULT 'normal',
    "status" TEXT NOT NULL DEFAULT 'open',
    "dueDate" TEXT,
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "StaffTask_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "StaffTask_assigneeId_status_idx" ON "StaffTask"("assigneeId", "status");
CREATE INDEX IF NOT EXISTS "StaffTask_department_status_idx" ON "StaffTask"("department", "status");
CREATE INDEX IF NOT EXISTS "StaffTask_dueDate_idx" ON "StaffTask"("dueDate");

-- ---------------------------------------------------------------- internal chat
CREATE TABLE IF NOT EXISTS "StaffChannel" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "department" TEXT,
    "titleAr" TEXT NOT NULL,
    "titleEn" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "StaffChannel_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "StaffChannel_key_key" ON "StaffChannel"("key");
CREATE INDEX IF NOT EXISTS "StaffChannel_kind_idx" ON "StaffChannel"("kind");
CREATE INDEX IF NOT EXISTS "StaffChannel_department_idx" ON "StaffChannel"("department");

CREATE TABLE IF NOT EXISTS "StaffChannelMember" (
    "id" TEXT NOT NULL,
    "channelId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "StaffChannelMember_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "StaffChannelMember_channelId_userId_key" ON "StaffChannelMember"("channelId", "userId");
CREATE INDEX IF NOT EXISTS "StaffChannelMember_userId_idx" ON "StaffChannelMember"("userId");

CREATE TABLE IF NOT EXISTS "StaffMessage" (
    "id" TEXT NOT NULL,
    "channelId" TEXT NOT NULL,
    "authorId" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "StaffMessage_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "StaffMessage_channelId_createdAt_idx" ON "StaffMessage"("channelId", "createdAt");
CREATE INDEX IF NOT EXISTS "StaffMessage_authorId_idx" ON "StaffMessage"("authorId");

-- ---------------------------------------------------------------- staff notifications
CREATE TABLE IF NOT EXISTS "StaffNotification" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT,
    "href" TEXT,
    "channelId" TEXT,
    "readAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "StaffNotification_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "StaffNotification_userId_readAt_createdAt_idx" ON "StaffNotification"("userId", "readAt", "createdAt");

-- ---------------------------------------------------------------- foreign keys
-- Added after the tables so a re-run against a partially applied state is safe.
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'StaffLeaveRequest_userId_fkey' AND conrelid = '"StaffLeaveRequest"'::regclass) THEN
        ALTER TABLE "StaffLeaveRequest" ADD CONSTRAINT "StaffLeaveRequest_userId_fkey"
            FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'StaffLeaveRequest_decidedById_fkey' AND conrelid = '"StaffLeaveRequest"'::regclass) THEN
        ALTER TABLE "StaffLeaveRequest" ADD CONSTRAINT "StaffLeaveRequest_decidedById_fkey"
            FOREIGN KEY ("decidedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'StaffWarning_userId_fkey' AND conrelid = '"StaffWarning"'::regclass) THEN
        ALTER TABLE "StaffWarning" ADD CONSTRAINT "StaffWarning_userId_fkey"
            FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'StaffWarning_issuedById_fkey' AND conrelid = '"StaffWarning"'::regclass) THEN
        ALTER TABLE "StaffWarning" ADD CONSTRAINT "StaffWarning_issuedById_fkey"
            FOREIGN KEY ("issuedById") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'StaffPromotion_userId_fkey' AND conrelid = '"StaffPromotion"'::regclass) THEN
        ALTER TABLE "StaffPromotion" ADD CONSTRAINT "StaffPromotion_userId_fkey"
            FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'StaffPromotion_approvedById_fkey' AND conrelid = '"StaffPromotion"'::regclass) THEN
        ALTER TABLE "StaffPromotion" ADD CONSTRAINT "StaffPromotion_approvedById_fkey"
            FOREIGN KEY ("approvedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'StaffReview_userId_fkey' AND conrelid = '"StaffReview"'::regclass) THEN
        ALTER TABLE "StaffReview" ADD CONSTRAINT "StaffReview_userId_fkey"
            FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'StaffReview_reviewerId_fkey' AND conrelid = '"StaffReview"'::regclass) THEN
        ALTER TABLE "StaffReview" ADD CONSTRAINT "StaffReview_reviewerId_fkey"
            FOREIGN KEY ("reviewerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'StaffWorkHistory_userId_fkey' AND conrelid = '"StaffWorkHistory"'::regclass) THEN
        ALTER TABLE "StaffWorkHistory" ADD CONSTRAINT "StaffWorkHistory_userId_fkey"
            FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'StaffTask_assigneeId_fkey' AND conrelid = '"StaffTask"'::regclass) THEN
        ALTER TABLE "StaffTask" ADD CONSTRAINT "StaffTask_assigneeId_fkey"
            FOREIGN KEY ("assigneeId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'StaffTask_createdById_fkey' AND conrelid = '"StaffTask"'::regclass) THEN
        ALTER TABLE "StaffTask" ADD CONSTRAINT "StaffTask_createdById_fkey"
            FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'StaffChannelMember_channelId_fkey' AND conrelid = '"StaffChannelMember"'::regclass) THEN
        ALTER TABLE "StaffChannelMember" ADD CONSTRAINT "StaffChannelMember_channelId_fkey"
            FOREIGN KEY ("channelId") REFERENCES "StaffChannel"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'StaffChannelMember_userId_fkey' AND conrelid = '"StaffChannelMember"'::regclass) THEN
        ALTER TABLE "StaffChannelMember" ADD CONSTRAINT "StaffChannelMember_userId_fkey"
            FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'StaffMessage_channelId_fkey' AND conrelid = '"StaffMessage"'::regclass) THEN
        ALTER TABLE "StaffMessage" ADD CONSTRAINT "StaffMessage_channelId_fkey"
            FOREIGN KEY ("channelId") REFERENCES "StaffChannel"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'StaffMessage_authorId_fkey' AND conrelid = '"StaffMessage"'::regclass) THEN
        ALTER TABLE "StaffMessage" ADD CONSTRAINT "StaffMessage_authorId_fkey"
            FOREIGN KEY ("authorId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'StaffNotification_userId_fkey' AND conrelid = '"StaffNotification"'::regclass) THEN
        ALTER TABLE "StaffNotification" ADD CONSTRAINT "StaffNotification_userId_fkey"
            FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;

-- ---------------------------------------------------------------- channel rows
-- One channel per department, plus a read-only announcements channel. The
-- department list is the RBAC list; a missing row here would mean a department
-- with no channel, which src/lib/staff/chat.ts reports instead of hiding.
INSERT INTO "StaffChannel" ("id", "key", "kind", "department", "titleAr", "titleEn") VALUES
    ('ch-dept-administrator',         'administrator',         'department', 'administrator',         'مدير النظام',           'System administration'),
    ('ch-dept-hr_manager',            'hr_manager',            'department', 'hr_manager',            'الموارد البشرية',        'Human resources'),
    ('ch-dept-management_supervisor', 'management_supervisor', 'department', 'management_supervisor', 'الإشراف الإداري',        'Supervision'),
    ('ch-dept-technical_support',     'technical_support',     'department', 'technical_support',     'الدعم الفني',            'Technical support'),
    ('ch-dept-customer_support',      'customer_support',      'department', 'customer_support',      'خدمة العملاء',           'Customer service'),
    ('ch-dept-content_review',        'content_review',        'department', 'content_review',        'مراجعة المحتوى',         'Content moderation'),
    ('ch-dept-user_management',       'user_management',       'department', 'user_management',       'إدارة المستخدمين',       'User management'),
    ('ch-dept-games_management',      'games_management',      'department', 'games_management',      'إدارة الألعاب',          'Game management'),
    ('ch-dept-ads_management',        'ads_management',        'department', 'ads_management',        'إدارة الإعلانات',        'Advertising management'),
    ('ch-dept-creator_management',    'creator_management',    'department', 'creator_management',    'إدارة صناع المحتوى',     'Creator management'),
    ('ch-dept-cybersecurity',         'cybersecurity',         'department', 'cybersecurity',         'الأمن السيبراني',        'Cybersecurity'),
    ('ch-dept-finance_review',        'finance_review',        'department', 'finance_review',        'المراجعة المالية',       'Financial review'),
    ('ch-dept-operations',            'operations',            'department', 'operations',            'التشغيل',                'Operations'),
    ('ch-announcements',              'announcements',         'announce',   NULL,                    'تعميمات الإدارة',        'Announcements')
ON CONFLICT ("key") DO NOTHING;
