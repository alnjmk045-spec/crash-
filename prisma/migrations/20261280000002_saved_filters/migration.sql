-- Per-admin saved list views. `params` holds the filter state a page already
-- understands (search text, status, and so on); this table never interprets it.
CREATE TABLE "SavedFilter" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "scope" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "params" JSONB NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "SavedFilter_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "SavedFilter_userId_scope_name_key" ON "SavedFilter"("userId", "scope", "name");
CREATE INDEX "SavedFilter_scope_idx" ON "SavedFilter"("scope");

ALTER TABLE "SavedFilter"
  ADD CONSTRAINT "SavedFilter_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
