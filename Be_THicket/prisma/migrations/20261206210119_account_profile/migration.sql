ALTER TABLE "users"
  ADD COLUMN "avatar_url" TEXT,
  ADD COLUMN "email_verified_at" TIMESTAMPTZ(6);

-- Keep accounts created before email verification was introduced usable.
UPDATE "users"
SET "email_verified_at" = "created_at"
WHERE "status" <> 'PENDING_VERIFICATION';

CREATE INDEX "refresh_tokens_user_revoked_idx" ON "refresh_tokens"("user_id", "revoked_at");
CREATE INDEX "audit_logs_actor_time_idx" ON "audit_logs"("actor_id", "created_at", "id");
CREATE INDEX "audit_logs_entity_time_idx" ON "audit_logs"("entity_type", "entity_id", "created_at", "id");
