BEGIN;

CREATE TYPE "StandKind" AS ENUM ('STANDARD', 'VIP', 'AWAY');
CREATE TYPE "SectionAudience" AS ENUM ('GENERAL', 'HOME', 'AWAY');
CREATE TYPE "SeatKind" AS ENUM ('STANDARD', 'VIP', 'PRIORITY');
CREATE TYPE "SeatState" AS ENUM ('ACTIVE', 'INACTIVE', 'MAINTENANCE');

ALTER TABLE "stadiums"
  ADD COLUMN "description" TEXT,
  ADD COLUMN "image_url" TEXT,
  ADD COLUMN "layout_url" TEXT,
  ADD COLUMN "capacity" INTEGER,
  ADD COLUMN "active" BOOLEAN NOT NULL DEFAULT true,
  ADD CONSTRAINT "stadiums_positive_capacity" CHECK ("capacity" > 0);

ALTER TABLE "gates"
  ADD COLUMN "name" TEXT,
  ADD COLUMN "active" BOOLEAN NOT NULL DEFAULT true;

ALTER TABLE "stands"
  ADD COLUMN "name" TEXT,
  ADD COLUMN "position" TEXT,
  ADD COLUMN "kind" "StandKind" NOT NULL DEFAULT 'STANDARD',
  ADD COLUMN "capacity" INTEGER,
  ADD COLUMN "active" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "gate_id" UUID,
  ADD CONSTRAINT "stands_positive_capacity" CHECK ("capacity" > 0),
  ADD CONSTRAINT "stands_gate_id_fkey" FOREIGN KEY ("gate_id")
    REFERENCES "gates"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

ALTER TABLE "sections"
  ADD COLUMN "name" TEXT,
  ADD COLUMN "position" TEXT,
  ADD COLUMN "capacity" INTEGER,
  ADD COLUMN "audience" "SectionAudience" NOT NULL DEFAULT 'GENERAL',
  ADD COLUMN "priority" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "active" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "gate_id" UUID,
  ADD CONSTRAINT "sections_positive_capacity" CHECK ("capacity" > 0),
  ADD CONSTRAINT "sections_gate_id_fkey" FOREIGN KEY ("gate_id")
    REFERENCES "gates"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

ALTER TABLE "seats"
  ADD COLUMN "kind" "SeatKind" NOT NULL DEFAULT 'STANDARD',
  ADD COLUMN "status" "SeatState" NOT NULL DEFAULT 'ACTIVE';
UPDATE "seats" SET "status" = 'INACTIVE' WHERE NOT "active";
ALTER TABLE "seats" ADD CONSTRAINT "seats_active_status_consistent"
  CHECK ("active" = ("status" = 'ACTIVE'));

CREATE INDEX "stands_gate_idx" ON "stands"("gate_id");
CREATE INDEX "sections_gate_idx" ON "sections"("gate_id");

COMMIT;
