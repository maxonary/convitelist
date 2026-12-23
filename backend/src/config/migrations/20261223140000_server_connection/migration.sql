CREATE TABLE "ServerConnection" (
    "id" INTEGER NOT NULL PRIMARY KEY CHECK ("id" = 1),
    "address" TEXT NOT NULL,
    "javaPort" INTEGER NOT NULL CHECK ("javaPort" BETWEEN 1 AND 65535),
    "bedrockPort" INTEGER NOT NULL CHECK ("bedrockPort" BETWEEN 1 AND 65535)
);
