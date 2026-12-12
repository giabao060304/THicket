CREATE TABLE "team_logos" (
    "id" UUID NOT NULL,
    "team_id" UUID NOT NULL,
    "image" BYTEA NOT NULL,
    CONSTRAINT "team_logos_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "team_logos_team_id_fkey" FOREIGN KEY ("team_id") REFERENCES "teams"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "team_logos_team_id_key" ON "team_logos"("team_id");
