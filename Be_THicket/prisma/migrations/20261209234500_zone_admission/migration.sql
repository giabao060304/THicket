BEGIN;

CREATE TABLE "match_sections" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "match_id" UUID NOT NULL REFERENCES "matches"("id") ON DELETE NO ACTION ON UPDATE NO ACTION,
    "section_id" UUID NOT NULL REFERENCES "sections"("id") ON DELETE NO ACTION ON UPDATE NO ACTION,
    "capacity" INTEGER NOT NULL CHECK ("capacity" > 0),
    CONSTRAINT "match_sections_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "match_sections_match_id_section_id_key" ON "match_sections" ("match_id", "section_id");
CREATE INDEX "match_sections_section_id_idx" ON "match_sections" ("section_id");

ALTER TABLE "seat_hold_items"
    ALTER COLUMN "match_seat_id" DROP NOT NULL,
    ADD COLUMN "match_section_id" UUID REFERENCES "match_sections"("id") ON DELETE NO ACTION ON UPDATE NO ACTION,
    ADD CONSTRAINT "seat_hold_items_admission_location_check"
      CHECK (num_nonnulls("match_seat_id", "match_section_id") = 1);
CREATE INDEX "seat_hold_items_match_section_id_released_at_idx" ON "seat_hold_items" ("match_section_id", "released_at");

ALTER TABLE "order_items"
    ALTER COLUMN "match_seat_id" DROP NOT NULL,
    ADD COLUMN "match_section_id" UUID REFERENCES "match_sections"("id") ON DELETE NO ACTION ON UPDATE NO ACTION,
    ADD CONSTRAINT "order_items_admission_location_check"
      CHECK (num_nonnulls("match_seat_id", "match_section_id") = 1);
CREATE INDEX "order_items_match_section_id_idx" ON "order_items" ("match_section_id");

ALTER TABLE "tickets" ALTER COLUMN "match_seat_id" DROP NOT NULL;

COMMIT;
