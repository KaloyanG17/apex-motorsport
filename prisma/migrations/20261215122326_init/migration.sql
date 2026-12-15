-- CreateEnum
CREATE TYPE "ChampionshipCode" AS ENUM ('F1', 'F2', 'F3');

-- CreateEnum
CREATE TYPE "SessionType" AS ENUM ('PRACTICE_1', 'PRACTICE_2', 'PRACTICE_3', 'SPRINT_QUALIFYING', 'SPRINT', 'QUALIFYING', 'RACE');

-- CreateEnum
CREATE TYPE "SessionStatus" AS ENUM ('SCHEDULED', 'LIVE', 'FINISHED', 'CANCELLED', 'DELAYED');

-- CreateEnum
CREATE TYPE "ResultStatus" AS ENUM ('CLASSIFIED', 'DNF', 'DNS', 'DSQ', 'NC');

-- CreateEnum
CREATE TYPE "StandingKind" AS ENUM ('DRIVER', 'TEAM');

-- CreateEnum
CREATE TYPE "NewsCategory" AS ENUM ('RACE_REPORT', 'QUALIFYING', 'TRANSFER', 'TECHNICAL', 'INTERVIEW', 'ANALYSIS', 'OFFICIAL', 'REGULATIONS', 'BUSINESS', 'OTHER');

-- CreateEnum
CREATE TYPE "SourceKind" AS ENUM ('RSS', 'API', 'OFFICIAL', 'MANUAL');

-- CreateEnum
CREATE TYPE "AssociationMethod" AS ENUM ('AUTO_ENTITY', 'MANUAL_VERIFIED', 'SOURCE_METADATA');

-- CreateEnum
CREATE TYPE "AssetAuthenticity" AS ENUM ('OFFICIAL', 'REPRESENTATIVE');

-- CreateEnum
CREATE TYPE "EntityKind" AS ENUM ('DRIVER', 'TEAM', 'CIRCUIT', 'MEETING', 'SESSION', 'SEASON', 'CHAMPIONSHIP');

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "displayName" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuthSession" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuthSession_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UserPreference" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "championships" "ChampionshipCode"[],
    "notifyBreakingNews" BOOLEAN NOT NULL DEFAULT false,
    "notifySessionStart" BOOLEAN NOT NULL DEFAULT false,
    "notifyFollowedNews" BOOLEAN NOT NULL DEFAULT false,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "UserPreference_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Follow" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "entityKind" "EntityKind" NOT NULL,
    "entityId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Follow_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SavedFeed" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "filter" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SavedFeed_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Bookmark" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "articleId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Bookmark_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ExternalRef" (
    "id" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "externalId" TEXT NOT NULL,
    "entityKind" "EntityKind" NOT NULL,
    "entityId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ExternalRef_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProviderSync" (
    "id" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "job" TEXT NOT NULL,
    "lastRunAt" TIMESTAMP(3),
    "lastOkAt" TIMESTAMP(3),
    "lastError" TEXT,
    "itemsLastRun" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "ProviderSync_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Championship" (
    "id" TEXT NOT NULL,
    "code" "ChampionshipCode" NOT NULL,
    "name" TEXT NOT NULL,
    "shortName" TEXT NOT NULL,

    CONSTRAINT "Championship_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Season" (
    "id" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "championshipId" TEXT NOT NULL,

    CONSTRAINT "Season_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Driver" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "firstName" TEXT NOT NULL,
    "lastName" TEXT NOT NULL,
    "code" TEXT,
    "nationality" TEXT,
    "dateOfBirth" TIMESTAMP(3),
    "biography" TEXT,
    "imageUrl" TEXT,
    "socials" JSONB,
    "isFixture" BOOLEAN NOT NULL DEFAULT false,
    "source" TEXT,
    "fetchedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Driver_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Team" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "fullName" TEXT,
    "base" TEXT,
    "foundedYear" INTEGER,
    "logoUrl" TEXT,
    "history" TEXT,
    "isFixture" BOOLEAN NOT NULL DEFAULT false,
    "source" TEXT,
    "fetchedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Team_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TeamSeasonEntry" (
    "id" TEXT NOT NULL,
    "teamId" TEXT NOT NULL,
    "seasonId" TEXT NOT NULL,
    "entryName" TEXT NOT NULL,
    "primaryColor" TEXT NOT NULL,
    "secondaryColor" TEXT,
    "chassis" TEXT,
    "powerUnit" TEXT,

    CONSTRAINT "TeamSeasonEntry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DriverSeasonEntry" (
    "id" TEXT NOT NULL,
    "driverId" TEXT NOT NULL,
    "seasonId" TEXT NOT NULL,
    "teamEntryId" TEXT NOT NULL,
    "carNumber" INTEGER,
    "startDate" TIMESTAMP(3),
    "endDate" TIMESTAMP(3),
    "isReserve" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "DriverSeasonEntry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Circuit" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "locality" TEXT,
    "country" TEXT,
    "latitude" DOUBLE PRECISION,
    "longitude" DOUBLE PRECISION,
    "lengthKm" DOUBLE PRECISION,
    "turns" INTEGER,
    "isFixture" BOOLEAN NOT NULL DEFAULT false,
    "source" TEXT,

    CONSTRAINT "Circuit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Meeting" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "seasonId" TEXT NOT NULL,
    "circuitId" TEXT NOT NULL,
    "round" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "officialName" TEXT,
    "country" TEXT,
    "startDate" TIMESTAMP(3) NOT NULL,
    "endDate" TIMESTAMP(3) NOT NULL,
    "isFixture" BOOLEAN NOT NULL DEFAULT false,
    "source" TEXT,
    "fetchedAt" TIMESTAMP(3),

    CONSTRAINT "Meeting_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Session" (
    "id" TEXT NOT NULL,
    "meetingId" TEXT NOT NULL,
    "type" "SessionType" NOT NULL,
    "name" TEXT NOT NULL,
    "startsAt" TIMESTAMP(3) NOT NULL,
    "endsAt" TIMESTAMP(3),
    "status" "SessionStatus" NOT NULL DEFAULT 'SCHEDULED',
    "source" TEXT,
    "fetchedAt" TIMESTAMP(3),

    CONSTRAINT "Session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SessionResult" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "driverId" TEXT NOT NULL,
    "position" INTEGER,
    "gridPosition" INTEGER,
    "status" "ResultStatus" NOT NULL DEFAULT 'CLASSIFIED',
    "points" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "laps" INTEGER,
    "timeMs" INTEGER,
    "gapMs" INTEGER,
    "bestLapMs" INTEGER,
    "source" TEXT,
    "fetchedAt" TIMESTAMP(3),

    CONSTRAINT "SessionResult_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Standing" (
    "id" TEXT NOT NULL,
    "seasonId" TEXT NOT NULL,
    "kind" "StandingKind" NOT NULL,
    "afterRound" INTEGER NOT NULL,
    "driverId" TEXT,
    "teamId" TEXT,
    "position" INTEGER NOT NULL,
    "points" DOUBLE PRECISION NOT NULL,
    "wins" INTEGER NOT NULL DEFAULT 0,
    "source" TEXT,
    "fetchedAt" TIMESTAMP(3),

    CONSTRAINT "Standing_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "NewsSource" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "homepage" TEXT NOT NULL,
    "kind" "SourceKind" NOT NULL,
    "feedUrl" TEXT,
    "championshipHint" "ChampionshipCode",
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "licenceNote" TEXT,
    "lastFetchedAt" TIMESTAMP(3),
    "lastError" TEXT,

    CONSTRAINT "NewsSource_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "NewsArticle" (
    "id" TEXT NOT NULL,
    "sourceId" TEXT NOT NULL,
    "externalId" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "canonicalUrl" TEXT NOT NULL,
    "dedupeKey" TEXT NOT NULL,
    "duplicateOfId" TEXT,
    "title" TEXT NOT NULL,
    "excerpt" TEXT,
    "imageUrl" TEXT,
    "author" TEXT,
    "publishedAt" TIMESTAMP(3) NOT NULL,
    "ingestedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "category" "NewsCategory" NOT NULL DEFAULT 'OTHER',
    "isBreaking" BOOLEAN NOT NULL DEFAULT false,
    "isFeatured" BOOLEAN NOT NULL DEFAULT false,
    "isFixture" BOOLEAN NOT NULL DEFAULT false,
    "seasonYear" INTEGER,
    "searchVector" tsvector,

    CONSTRAINT "NewsArticle_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ArticleChampionship" (
    "articleId" TEXT NOT NULL,
    "championshipId" TEXT NOT NULL,
    "method" "AssociationMethod" NOT NULL,
    "confidence" DOUBLE PRECISION NOT NULL DEFAULT 1,

    CONSTRAINT "ArticleChampionship_pkey" PRIMARY KEY ("articleId","championshipId")
);

-- CreateTable
CREATE TABLE "ArticleDriver" (
    "articleId" TEXT NOT NULL,
    "driverId" TEXT NOT NULL,
    "method" "AssociationMethod" NOT NULL,
    "confidence" DOUBLE PRECISION NOT NULL DEFAULT 1,
    "isPrimary" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "ArticleDriver_pkey" PRIMARY KEY ("articleId","driverId")
);

-- CreateTable
CREATE TABLE "ArticleTeam" (
    "articleId" TEXT NOT NULL,
    "teamId" TEXT NOT NULL,
    "method" "AssociationMethod" NOT NULL,
    "confidence" DOUBLE PRECISION NOT NULL DEFAULT 1,
    "isPrimary" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "ArticleTeam_pkey" PRIMARY KEY ("articleId","teamId")
);

-- CreateTable
CREATE TABLE "ArticleMeeting" (
    "articleId" TEXT NOT NULL,
    "meetingId" TEXT NOT NULL,
    "method" "AssociationMethod" NOT NULL,
    "confidence" DOUBLE PRECISION NOT NULL DEFAULT 1,

    CONSTRAINT "ArticleMeeting_pkey" PRIMARY KEY ("articleId","meetingId")
);

-- CreateTable
CREATE TABLE "HelmetAsset" (
    "id" TEXT NOT NULL,
    "driverId" TEXT NOT NULL,
    "seasonYear" INTEGER NOT NULL,
    "label" TEXT NOT NULL,
    "modelUrl" TEXT,
    "liverySpec" JSONB,
    "authenticity" "AssetAuthenticity" NOT NULL DEFAULT 'REPRESENTATIVE',
    "credit" TEXT,
    "licence" TEXT,

    CONSTRAINT "HelmetAsset_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CarAsset" (
    "id" TEXT NOT NULL,
    "teamId" TEXT NOT NULL,
    "seasonYear" INTEGER NOT NULL,
    "championship" "ChampionshipCode" NOT NULL,
    "label" TEXT NOT NULL,
    "modelUrl" TEXT,
    "liverySpec" JSONB,
    "authenticity" "AssetAuthenticity" NOT NULL DEFAULT 'REPRESENTATIVE',
    "credit" TEXT,
    "licence" TEXT,

    CONSTRAINT "CarAsset_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CircuitAsset" (
    "id" TEXT NOT NULL,
    "circuitId" TEXT NOT NULL,
    "layout" JSONB NOT NULL,
    "source" TEXT,
    "authenticity" "AssetAuthenticity" NOT NULL DEFAULT 'REPRESENTATIVE',
    "validFrom" INTEGER,

    CONSTRAINT "CircuitAsset_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE INDEX "AuthSession_userId_idx" ON "AuthSession"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "UserPreference_userId_key" ON "UserPreference"("userId");

-- CreateIndex
CREATE INDEX "Follow_entityKind_entityId_idx" ON "Follow"("entityKind", "entityId");

-- CreateIndex
CREATE UNIQUE INDEX "Follow_userId_entityKind_entityId_key" ON "Follow"("userId", "entityKind", "entityId");

-- CreateIndex
CREATE UNIQUE INDEX "SavedFeed_userId_name_key" ON "SavedFeed"("userId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "Bookmark_userId_articleId_key" ON "Bookmark"("userId", "articleId");

-- CreateIndex
CREATE INDEX "ExternalRef_entityKind_entityId_idx" ON "ExternalRef"("entityKind", "entityId");

-- CreateIndex
CREATE UNIQUE INDEX "ExternalRef_provider_entityKind_externalId_key" ON "ExternalRef"("provider", "entityKind", "externalId");

-- CreateIndex
CREATE UNIQUE INDEX "ProviderSync_provider_job_key" ON "ProviderSync"("provider", "job");

-- CreateIndex
CREATE UNIQUE INDEX "Championship_code_key" ON "Championship"("code");

-- CreateIndex
CREATE UNIQUE INDEX "Season_championshipId_year_key" ON "Season"("championshipId", "year");

-- CreateIndex
CREATE UNIQUE INDEX "Driver_slug_key" ON "Driver"("slug");

-- CreateIndex
CREATE INDEX "Driver_lastName_idx" ON "Driver"("lastName");

-- CreateIndex
CREATE UNIQUE INDEX "Team_slug_key" ON "Team"("slug");

-- CreateIndex
CREATE INDEX "TeamSeasonEntry_seasonId_idx" ON "TeamSeasonEntry"("seasonId");

-- CreateIndex
CREATE UNIQUE INDEX "TeamSeasonEntry_teamId_seasonId_key" ON "TeamSeasonEntry"("teamId", "seasonId");

-- CreateIndex
CREATE INDEX "DriverSeasonEntry_seasonId_idx" ON "DriverSeasonEntry"("seasonId");

-- CreateIndex
CREATE INDEX "DriverSeasonEntry_teamEntryId_idx" ON "DriverSeasonEntry"("teamEntryId");

-- CreateIndex
CREATE UNIQUE INDEX "DriverSeasonEntry_driverId_seasonId_teamEntryId_key" ON "DriverSeasonEntry"("driverId", "seasonId", "teamEntryId");

-- CreateIndex
CREATE UNIQUE INDEX "Circuit_slug_key" ON "Circuit"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "Meeting_slug_key" ON "Meeting"("slug");

-- CreateIndex
CREATE INDEX "Meeting_startDate_idx" ON "Meeting"("startDate");

-- CreateIndex
CREATE UNIQUE INDEX "Meeting_seasonId_round_key" ON "Meeting"("seasonId", "round");

-- CreateIndex
CREATE INDEX "Session_startsAt_idx" ON "Session"("startsAt");

-- CreateIndex
CREATE UNIQUE INDEX "Session_meetingId_type_name_key" ON "Session"("meetingId", "type", "name");

-- CreateIndex
CREATE INDEX "SessionResult_driverId_idx" ON "SessionResult"("driverId");

-- CreateIndex
CREATE UNIQUE INDEX "SessionResult_sessionId_driverId_key" ON "SessionResult"("sessionId", "driverId");

-- CreateIndex
CREATE INDEX "Standing_seasonId_kind_afterRound_idx" ON "Standing"("seasonId", "kind", "afterRound");

-- CreateIndex
CREATE UNIQUE INDEX "Standing_seasonId_kind_afterRound_driverId_teamId_key" ON "Standing"("seasonId", "kind", "afterRound", "driverId", "teamId");

-- CreateIndex
CREATE UNIQUE INDEX "NewsSource_slug_key" ON "NewsSource"("slug");

-- CreateIndex
CREATE INDEX "NewsArticle_canonicalUrl_idx" ON "NewsArticle"("canonicalUrl");

-- CreateIndex
CREATE INDEX "NewsArticle_dedupeKey_idx" ON "NewsArticle"("dedupeKey");

-- CreateIndex
CREATE INDEX "NewsArticle_publishedAt_idx" ON "NewsArticle"("publishedAt" DESC);

-- CreateIndex
CREATE INDEX "NewsArticle_duplicateOfId_idx" ON "NewsArticle"("duplicateOfId");

-- CreateIndex
CREATE UNIQUE INDEX "NewsArticle_sourceId_externalId_key" ON "NewsArticle"("sourceId", "externalId");

-- CreateIndex
CREATE INDEX "ArticleChampionship_championshipId_idx" ON "ArticleChampionship"("championshipId");

-- CreateIndex
CREATE INDEX "ArticleDriver_driverId_idx" ON "ArticleDriver"("driverId");

-- CreateIndex
CREATE INDEX "ArticleTeam_teamId_idx" ON "ArticleTeam"("teamId");

-- CreateIndex
CREATE INDEX "ArticleMeeting_meetingId_idx" ON "ArticleMeeting"("meetingId");

-- CreateIndex
CREATE INDEX "HelmetAsset_driverId_seasonYear_idx" ON "HelmetAsset"("driverId", "seasonYear");

-- CreateIndex
CREATE INDEX "CarAsset_teamId_seasonYear_idx" ON "CarAsset"("teamId", "seasonYear");

-- CreateIndex
CREATE INDEX "CircuitAsset_circuitId_idx" ON "CircuitAsset"("circuitId");

-- AddForeignKey
ALTER TABLE "AuthSession" ADD CONSTRAINT "AuthSession_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserPreference" ADD CONSTRAINT "UserPreference_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Follow" ADD CONSTRAINT "Follow_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SavedFeed" ADD CONSTRAINT "SavedFeed_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Bookmark" ADD CONSTRAINT "Bookmark_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Bookmark" ADD CONSTRAINT "Bookmark_articleId_fkey" FOREIGN KEY ("articleId") REFERENCES "NewsArticle"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Season" ADD CONSTRAINT "Season_championshipId_fkey" FOREIGN KEY ("championshipId") REFERENCES "Championship"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TeamSeasonEntry" ADD CONSTRAINT "TeamSeasonEntry_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "Team"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TeamSeasonEntry" ADD CONSTRAINT "TeamSeasonEntry_seasonId_fkey" FOREIGN KEY ("seasonId") REFERENCES "Season"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DriverSeasonEntry" ADD CONSTRAINT "DriverSeasonEntry_driverId_fkey" FOREIGN KEY ("driverId") REFERENCES "Driver"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DriverSeasonEntry" ADD CONSTRAINT "DriverSeasonEntry_seasonId_fkey" FOREIGN KEY ("seasonId") REFERENCES "Season"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DriverSeasonEntry" ADD CONSTRAINT "DriverSeasonEntry_teamEntryId_fkey" FOREIGN KEY ("teamEntryId") REFERENCES "TeamSeasonEntry"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Meeting" ADD CONSTRAINT "Meeting_seasonId_fkey" FOREIGN KEY ("seasonId") REFERENCES "Season"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Meeting" ADD CONSTRAINT "Meeting_circuitId_fkey" FOREIGN KEY ("circuitId") REFERENCES "Circuit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Session" ADD CONSTRAINT "Session_meetingId_fkey" FOREIGN KEY ("meetingId") REFERENCES "Meeting"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SessionResult" ADD CONSTRAINT "SessionResult_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "Session"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SessionResult" ADD CONSTRAINT "SessionResult_driverId_fkey" FOREIGN KEY ("driverId") REFERENCES "Driver"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Standing" ADD CONSTRAINT "Standing_seasonId_fkey" FOREIGN KEY ("seasonId") REFERENCES "Season"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Standing" ADD CONSTRAINT "Standing_driverId_fkey" FOREIGN KEY ("driverId") REFERENCES "Driver"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Standing" ADD CONSTRAINT "Standing_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "Team"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NewsArticle" ADD CONSTRAINT "NewsArticle_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "NewsSource"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NewsArticle" ADD CONSTRAINT "NewsArticle_duplicateOfId_fkey" FOREIGN KEY ("duplicateOfId") REFERENCES "NewsArticle"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ArticleChampionship" ADD CONSTRAINT "ArticleChampionship_articleId_fkey" FOREIGN KEY ("articleId") REFERENCES "NewsArticle"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ArticleChampionship" ADD CONSTRAINT "ArticleChampionship_championshipId_fkey" FOREIGN KEY ("championshipId") REFERENCES "Championship"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ArticleDriver" ADD CONSTRAINT "ArticleDriver_articleId_fkey" FOREIGN KEY ("articleId") REFERENCES "NewsArticle"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ArticleDriver" ADD CONSTRAINT "ArticleDriver_driverId_fkey" FOREIGN KEY ("driverId") REFERENCES "Driver"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ArticleTeam" ADD CONSTRAINT "ArticleTeam_articleId_fkey" FOREIGN KEY ("articleId") REFERENCES "NewsArticle"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ArticleTeam" ADD CONSTRAINT "ArticleTeam_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "Team"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ArticleMeeting" ADD CONSTRAINT "ArticleMeeting_articleId_fkey" FOREIGN KEY ("articleId") REFERENCES "NewsArticle"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ArticleMeeting" ADD CONSTRAINT "ArticleMeeting_meetingId_fkey" FOREIGN KEY ("meetingId") REFERENCES "Meeting"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HelmetAsset" ADD CONSTRAINT "HelmetAsset_driverId_fkey" FOREIGN KEY ("driverId") REFERENCES "Driver"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CarAsset" ADD CONSTRAINT "CarAsset_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "Team"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CircuitAsset" ADD CONSTRAINT "CircuitAsset_circuitId_fkey" FOREIGN KEY ("circuitId") REFERENCES "Circuit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
