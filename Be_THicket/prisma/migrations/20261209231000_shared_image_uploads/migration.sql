BEGIN;

CREATE TYPE "ImageSlot" AS ENUM ('TEAM_LOGO', 'COMPETITION_LOGO', 'STADIUM_PHOTO', 'STADIUM_MAP', 'NEWS_COVER', 'AVATAR');

ALTER TABLE "team_logos" RENAME TO "image_assets";
ALTER TABLE "image_assets" RENAME CONSTRAINT "team_logos_pkey" TO "image_assets_pkey";
ALTER TABLE "image_assets" RENAME CONSTRAINT "team_logos_team_id_fkey" TO "image_assets_team_id_fkey";

ALTER TABLE "image_assets"
    ADD COLUMN "slot" "ImageSlot" NOT NULL DEFAULT 'TEAM_LOGO',
    ADD COLUMN "competition_id" UUID,
    ADD COLUMN "stadium_id" UUID,
    ADD COLUMN "news_id" UUID,
    ADD COLUMN "user_id" UUID,
    ALTER COLUMN "team_id" DROP NOT NULL,
    ADD CONSTRAINT "image_assets_competition_id_fkey" FOREIGN KEY ("competition_id") REFERENCES "competitions"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    ADD CONSTRAINT "image_assets_stadium_id_fkey" FOREIGN KEY ("stadium_id") REFERENCES "stadiums"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    ADD CONSTRAINT "image_assets_news_id_fkey" FOREIGN KEY ("news_id") REFERENCES "news"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    ADD CONSTRAINT "image_assets_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    ADD CONSTRAINT "image_assets_owner_check" CHECK (
        num_nonnulls("team_id", "competition_id", "stadium_id", "news_id", "user_id") = 1
        AND (
            ("slot" = 'TEAM_LOGO' AND "team_id" IS NOT NULL)
            OR ("slot" = 'COMPETITION_LOGO' AND "competition_id" IS NOT NULL)
            OR ("slot" IN ('STADIUM_PHOTO', 'STADIUM_MAP') AND "stadium_id" IS NOT NULL)
            OR ("slot" = 'NEWS_COVER' AND "news_id" IS NOT NULL)
            OR ("slot" = 'AVATAR' AND "user_id" IS NOT NULL)
        )
    );

ALTER TABLE "image_assets" ALTER COLUMN "slot" DROP DEFAULT;

DROP INDEX "team_logos_team_id_key";
CREATE UNIQUE INDEX "image_assets_team_id_slot_key" ON "image_assets"("team_id", "slot");
CREATE UNIQUE INDEX "image_assets_competition_id_slot_key" ON "image_assets"("competition_id", "slot");
CREATE UNIQUE INDEX "image_assets_stadium_id_slot_key" ON "image_assets"("stadium_id", "slot");
CREATE UNIQUE INDEX "image_assets_news_id_slot_key" ON "image_assets"("news_id", "slot");
CREATE UNIQUE INDEX "image_assets_user_id_slot_key" ON "image_assets"("user_id", "slot");

COMMIT;
