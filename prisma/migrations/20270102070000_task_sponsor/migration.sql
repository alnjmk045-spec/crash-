-- A task can carry a sponsor: a name on the card and, when the owner gives one,
-- a link the name opens. The task's reward and its rules do not change with it.
ALTER TABLE "Task" ADD COLUMN "sponsorName" TEXT;
ALTER TABLE "Task" ADD COLUMN "sponsorUrl" TEXT;
ALTER TABLE "Task" ADD COLUMN "sponsorLogoUrl" TEXT;
