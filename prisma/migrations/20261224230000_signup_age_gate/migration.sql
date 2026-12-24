-- Signup age gate: the declared date of birth and the moment the member
-- confirmed they are 18 or older. Both nullable so existing rows stay valid.
ALTER TABLE "User" ADD COLUMN "dateOfBirth" TIMESTAMP(3),
ADD COLUMN "ageConfirmedAt" TIMESTAMP(3);
