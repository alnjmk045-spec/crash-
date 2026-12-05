-- Video uploads now land as drafts until an admin publishes them, so a post
-- never goes public unreviewed. DRAFT joins the existing statuses, and a post
-- gets an optional title that the feed and the share card can use.
ALTER TYPE "VideoStatus" ADD VALUE IF NOT EXISTS 'DRAFT';

ALTER TABLE "Video" ADD COLUMN IF NOT EXISTS "title" TEXT;
