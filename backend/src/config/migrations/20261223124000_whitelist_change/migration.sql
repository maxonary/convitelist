CREATE TABLE "WhitelistChange" (
    "accountName" TEXT NOT NULL PRIMARY KEY COLLATE NOCASE,
    "approved" BOOLEAN NOT NULL,
    "revision" INTEGER NOT NULL DEFAULT 0
);

INSERT OR IGNORE INTO "WhitelistChange" ("accountName", "approved")
SELECT "minecraftUsername", 1
FROM "User"
WHERE "approved" = 1 AND "gameType" = 'Java Edition'
  AND length("minecraftUsername") BETWEEN 3 AND 16
  AND "minecraftUsername" NOT GLOB '*[^A-Za-z0-9_]*';

INSERT OR IGNORE INTO "WhitelistChange" ("accountName", "approved")
SELECT '.' || replace("minecraftUsername", ' ', '_'), 1
FROM "User"
WHERE "approved" = 1 AND "gameType" = 'Bedrock Edition'
  AND length("minecraftUsername") BETWEEN 3 AND 16
  AND "minecraftUsername" NOT GLOB '*[^A-Za-z0-9_ ]*'
  AND substr("minecraftUsername", 1, 1) <> ' '
  AND substr("minecraftUsername", -1, 1) <> ' ';
