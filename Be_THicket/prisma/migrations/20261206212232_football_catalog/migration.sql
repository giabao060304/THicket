BEGIN;

ALTER TABLE "teams"
  ADD COLUMN "code" TEXT,
  ADD COLUMN "short_name" TEXT,
  ADD COLUMN "description" TEXT,
  ADD COLUMN "active" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "home_stadium_id" UUID;

ALTER TABLE "competitions"
  ADD COLUMN "code" TEXT,
  ADD COLUMN "logo_url" TEXT,
  ADD COLUMN "description" TEXT,
  ADD COLUMN "active" BOOLEAN NOT NULL DEFAULT true;

UPDATE "teams" SET "code" = 'TEAM-' || upper("id"::text);
UPDATE "competitions" SET "code" = 'COMP-' || upper("id"::text);

ALTER TABLE "teams" ALTER COLUMN "code" SET NOT NULL;
ALTER TABLE "competitions" ALTER COLUMN "code" SET NOT NULL;
CREATE UNIQUE INDEX "teams_code_key" ON "teams"("code");
CREATE UNIQUE INDEX "competitions_code_key" ON "competitions"("code");

ALTER TABLE "teams" ADD CONSTRAINT "teams_home_stadium_id_fkey" FOREIGN KEY ("home_stadium_id")
  REFERENCES "stadiums"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;
CREATE INDEX "teams_home_stadium_idx" ON "teams"("home_stadium_id");

CREATE TYPE "SeasonStatus" AS ENUM ('DRAFT', 'ACTIVE', 'ENDED');
ALTER TABLE "seasons"
  ADD COLUMN "starts_on" DATE,
  ADD COLUMN "ends_on" DATE,
  ADD COLUMN "status" "SeasonStatus" NOT NULL DEFAULT 'DRAFT',
  ADD CONSTRAINT "seasons_valid_dates" CHECK (
    ("starts_on" IS NULL AND "ends_on" IS NULL AND "status" = 'DRAFT')
    OR ("starts_on" IS NOT NULL AND "ends_on" IS NOT NULL AND "starts_on" <= "ends_on")
  );

CREATE INDEX "matches_season_id_idx" ON "matches"("season_id", "id");
CREATE INDEX "matches_home_team_idx" ON "matches"("home_team_id");
CREATE INDEX "matches_away_team_idx" ON "matches"("away_team_id");

COMMIT;
