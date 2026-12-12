BEGIN;

ALTER TABLE "news" ADD COLUMN "inline_images" JSONB NOT NULL DEFAULT '[]'::jsonb;

ALTER TABLE "image_assets" DROP CONSTRAINT "image_assets_owner_check";
ALTER TABLE "image_assets" ADD CONSTRAINT "image_assets_owner_check" CHECK (
    num_nonnulls("team_id", "competition_id", "stadium_id", "news_id", "user_id") = 1
    AND (
        ("slot" = 'TEAM_LOGO' AND "team_id" IS NOT NULL)
        OR ("slot" = 'COMPETITION_LOGO' AND "competition_id" IS NOT NULL)
        OR ("slot" IN ('STADIUM_PHOTO', 'STADIUM_MAP') AND "stadium_id" IS NOT NULL)
        OR ("slot" IN ('NEWS_COVER', 'NEWS_INLINE') AND "news_id" IS NOT NULL)
        OR ("slot" = 'AVATAR' AND "user_id" IS NOT NULL)
    )
);

CREATE INDEX "image_assets_news_id_idx" ON "image_assets"("news_id");
CREATE UNIQUE INDEX "image_assets_news_cover_key" ON "image_assets"("news_id") WHERE "slot" = 'NEWS_COVER';
DROP INDEX "image_assets_news_id_slot_key";

COMMIT;
