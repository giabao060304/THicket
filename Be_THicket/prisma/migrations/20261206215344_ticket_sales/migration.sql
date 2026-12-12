BEGIN;
ALTER TABLE "payments"
  ADD COLUMN "provider_order_code" BIGINT,
  ADD COLUMN "checkout_url" TEXT,
  ADD COLUMN "qr_code" TEXT,
  ADD COLUMN "review_reason" TEXT;
CREATE UNIQUE INDEX "payments_provider_order_code_key" ON "payments"("provider_order_code");
CREATE INDEX "payments_order_provider_status_idx" ON "payments"("order_id", "provider", "status");

ALTER TABLE "promotions"
  ADD COLUMN "max_uses_per_user" INTEGER,
  ADD COLUMN "min_amount" BIGINT,
  ADD COLUMN "max_discount" BIGINT,
  ADD COLUMN "active" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "section_id" UUID CONSTRAINT "promotions_section_id_fkey"
    REFERENCES "sections"("id") ON DELETE NO ACTION ON UPDATE NO ACTION,
  ADD COLUMN "ticket_type_id" UUID CONSTRAINT "promotions_ticket_type_id_fkey"
    REFERENCES "ticket_types"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

UPDATE "seat_hold_items" AS item SET "released_at" = hold."updated_at"
FROM "seat_holds" AS hold WHERE item."hold_id" = hold."id" AND item."released_at" IS NULL AND hold."status" <> 'ACTIVE';
CREATE UNIQUE INDEX "seat_hold_items_one_active_per_seat"
  ON "seat_hold_items"("match_seat_id") WHERE "released_at" IS NULL;
CREATE UNIQUE INDEX "tickets_one_effective_per_seat" ON "tickets"("match_seat_id")
  WHERE "status" IN ('ISSUED', 'USED', 'SUSPENDED');
CREATE INDEX "seat_holds_status_expiry_idx" ON "seat_holds"("status", "expires_at");
CREATE INDEX "seat_holds_match_user_status_idx" ON "seat_holds"("match_id", "user_id", "status");
CREATE INDEX "promotion_usages_promotion_user_idx" ON "promotion_usages"("promotion_id", "user_id");
COMMIT;
