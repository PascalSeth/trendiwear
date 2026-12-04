BEGIN;
CREATE TABLE IF NOT EXISTS "SellerAllowance" (
  "professionalId" text NOT NULL REFERENCES "ProfessionalProfile"("id") ON DELETE CASCADE,
  "period" text NOT NULL, "kind" text NOT NULL, "used" integer NOT NULL DEFAULT 0,
  PRIMARY KEY ("professionalId", "period", "kind")
);
ALTER TABLE "ProfessionalProfile" ALTER COLUMN "aiCreditsBalance" SET DEFAULT 0;
COMMIT;
