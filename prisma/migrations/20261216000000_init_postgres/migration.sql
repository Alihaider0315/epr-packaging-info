-- CreateTable
CREATE TABLE "Session" (
    "id" TEXT NOT NULL,
    "shop" TEXT NOT NULL,
    "state" TEXT NOT NULL,
    "isOnline" BOOLEAN NOT NULL DEFAULT false,
    "scope" TEXT,
    "expires" TIMESTAMP(3),
    "accessToken" TEXT NOT NULL,
    "userId" BIGINT,
    "firstName" TEXT,
    "lastName" TEXT,
    "email" TEXT,
    "accountOwner" BOOLEAN NOT NULL DEFAULT false,
    "locale" TEXT,
    "collaborator" BOOLEAN DEFAULT false,
    "emailVerified" BOOLEAN DEFAULT false,
    "refreshToken" TEXT,
    "refreshTokenExpires" TIMESTAMP(3),

    CONSTRAINT "Session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EprSettings" (
    "id" TEXT NOT NULL,
    "shop" TEXT NOT NULL,
    "franceIdu" TEXT NOT NULL DEFAULT '',
    "germanyLucid" TEXT NOT NULL DEFAULT '',
    "weeeNumber" TEXT NOT NULL DEFAULT '',
    "spainEpr" TEXT NOT NULL DEFAULT '',
    "italyEpr" TEXT NOT NULL DEFAULT '',
    "batteryEpr" TEXT NOT NULL DEFAULT '',
    "defaultSortingInfo" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EprSettings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "EprSettings_shop_key" ON "EprSettings"("shop");
