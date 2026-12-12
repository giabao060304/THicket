BEGIN;
ALTER TABLE "ticket_check_ins" ALTER COLUMN "ticket_id" DROP NOT NULL;
ALTER TABLE "ticket_check_ins" ADD COLUMN "match_id" UUID CONSTRAINT "ticket_check_ins_match_id_fkey"
  REFERENCES "matches"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;
UPDATE "ticket_check_ins" AS entry SET "match_id" = seat."match_id"
FROM "tickets" AS ticket JOIN "match_seats" AS seat ON seat."id" = ticket."match_seat_id"
WHERE entry."ticket_id" = ticket."id";
ALTER TABLE "ticket_check_ins" ADD CONSTRAINT "ticket_check_ins_success_has_ticket" CHECK (NOT "success" OR "ticket_id" IS NOT NULL);
CREATE UNIQUE INDEX "ticket_check_ins_one_success_idx" ON "ticket_check_ins"("ticket_id") WHERE "success";
CREATE INDEX "ticket_check_ins_match_time_idx" ON "ticket_check_ins"("match_id", "created_at");

ALTER TABLE "refunds" ADD COLUMN "resolution_note" TEXT, ADD COLUMN "completed_at" TIMESTAMPTZ(6);
UPDATE "refunds" SET "completed_at" = "updated_at" WHERE "status" = 'SUCCESS' AND "completed_at" IS NULL;
CREATE UNIQUE INDEX "refunds_completed_reference_idx" ON "refunds"("provider_reference")
  WHERE "status" = 'SUCCESS' AND "provider_reference" IS NOT NULL;
CREATE INDEX "refunds_order_status_idx" ON "refunds"("order_id", "status");
CREATE INDEX "refunds_completed_at_idx" ON "refunds"("completed_at");

ALTER TABLE "staff_assignments" ADD COLUMN "cancelled_at" TIMESTAMPTZ(6);
CREATE INDEX "staff_assignments_user_shift_idx" ON "staff_assignments"("user_id", "cancelled_at", "starts_at");

ALTER TABLE "notifications"
  ADD COLUMN "event_key" TEXT, ADD COLUMN "email_to" TEXT,
  ADD COLUMN "email_state" TEXT NOT NULL DEFAULT 'SKIPPED', ADD COLUMN "email_attempts" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "next_attempt_at" TIMESTAMPTZ(6), ADD COLUMN "claimed_at" TIMESTAMPTZ(6),
  ADD COLUMN "sent_at" TIMESTAMPTZ(6), ADD COLUMN "email_error" TEXT;
CREATE UNIQUE INDEX "notifications_event_key_key" ON "notifications"("event_key");
CREATE INDEX "notifications_user_id_idx" ON "notifications"("user_id", "id");
CREATE INDEX "notifications_delivery_idx" ON "notifications"("email_state", "next_attempt_at");

ALTER TABLE "support_requests" ADD COLUMN "category" TEXT NOT NULL DEFAULT 'OTHER', ADD COLUMN "resolution" TEXT,
  ADD COLUMN "ticket_id" UUID CONSTRAINT "support_requests_ticket_id_fkey"
  REFERENCES "tickets"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;
CREATE INDEX "support_requests_customer_idx" ON "support_requests"("customer_id", "id");
CREATE INDEX "support_requests_assignee_status_idx" ON "support_requests"("assigned_to", "status");
CREATE INDEX "support_messages_request_idx" ON "support_messages"("request_id", "id");

ALTER TABLE "news" ADD COLUMN "summary" TEXT, ADD COLUMN "image_url" TEXT,
  ADD COLUMN "category" TEXT NOT NULL DEFAULT 'GENERAL', ADD COLUMN "status" TEXT NOT NULL DEFAULT 'DRAFT',
  ADD COLUMN "featured" BOOLEAN NOT NULL DEFAULT false;
UPDATE "news" SET "status" = 'PUBLISHED' WHERE "published_at" IS NOT NULL;
CREATE INDEX "news_publication_idx" ON "news"("status", "published_at");
COMMIT;
