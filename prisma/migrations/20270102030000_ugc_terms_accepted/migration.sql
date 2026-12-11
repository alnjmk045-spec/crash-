-- When this member accepted the community (UGC) rules. Nullable and additive:
-- existing rows stay null, which is the correct "never accepted" state.
ALTER TABLE "User" ADD COLUMN "ugcTermsAcceptedAt" TIMESTAMP(3);
