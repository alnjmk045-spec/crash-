-- One internal call-to-action button per image post.
ALTER TABLE "Video" ADD COLUMN IF NOT EXISTS "ctaLabel" TEXT;
ALTER TABLE "Video" ADD COLUMN IF NOT EXISTS "ctaHref" TEXT;
