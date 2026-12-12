BEGIN;

ALTER TABLE "seat_holds" ADD COLUMN "cart_version" INTEGER,
    ADD CONSTRAINT "seat_holds_cart_version_check" CHECK ("cart_version" IS NULL OR ("cart_version" > 0 AND "user_id" IS NOT NULL AND "created_by" IS NULL));

CREATE UNIQUE INDEX "seat_holds_one_active_cart_per_match"
    ON "seat_holds" ("match_id", "user_id") WHERE "cart_version" IS NOT NULL AND "status" = 'ACTIVE';

ALTER TABLE "seat_hold_items" ADD COLUMN "ticket_type_id" UUID,
    ADD CONSTRAINT "seat_hold_items_ticket_type_id_fkey" FOREIGN KEY ("ticket_type_id") REFERENCES "ticket_types"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

ALTER TABLE "orders" ADD COLUMN "customer_name" TEXT, ADD COLUMN "invoice_details" JSONB;

COMMIT;
