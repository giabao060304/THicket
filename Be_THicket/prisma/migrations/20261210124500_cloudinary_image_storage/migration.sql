BEGIN;

ALTER TABLE "image_assets"
    ALTER COLUMN "image" DROP NOT NULL,
    ADD COLUMN "cloudinary_public_id" TEXT,
    ADD CONSTRAINT "image_assets_storage_check" CHECK (num_nonnulls("image", "cloudinary_public_id") = 1);

CREATE UNIQUE INDEX "image_assets_cloudinary_public_id_key" ON "image_assets" ("cloudinary_public_id");

CREATE TABLE "image_cleanup_jobs" (
    "public_id" TEXT PRIMARY KEY,
    "available_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX "image_cleanup_jobs_available_at_idx" ON "image_cleanup_jobs" ("available_at");

CREATE FUNCTION "sync_image_cleanup_jobs"() RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
    IF TG_OP = 'DELETE' OR TG_OP = 'UPDATE' THEN
        IF OLD."cloudinary_public_id" IS NOT NULL
            AND (TG_OP = 'DELETE' OR OLD."cloudinary_public_id" IS DISTINCT FROM NEW."cloudinary_public_id") THEN
            INSERT INTO "image_cleanup_jobs" ("public_id") VALUES (OLD."cloudinary_public_id")
                ON CONFLICT ("public_id") DO UPDATE SET "available_at" = CURRENT_TIMESTAMP;
        END IF;
    END IF;

    IF TG_OP <> 'DELETE' AND NEW."cloudinary_public_id" IS NOT NULL THEN
        DELETE FROM "image_cleanup_jobs" WHERE "public_id" = NEW."cloudinary_public_id";
    END IF;
    RETURN NULL;
END;
$$;

CREATE TRIGGER "image_assets_cleanup_trigger"
    AFTER INSERT OR UPDATE OF "cloudinary_public_id" OR DELETE ON "image_assets"
    FOR EACH ROW EXECUTE FUNCTION "sync_image_cleanup_jobs"();

COMMIT;
