-- Interest groups become circles. The old savings circles held targets and pledges; their
-- name, description and members carry over to a discussion circle and the money fields go away.

-- AlterTable: rename groups to circles
ALTER TABLE "interest_groups" RENAME TO "circles";
ALTER TABLE "circles" RENAME CONSTRAINT "interest_groups_pkey" TO "circles_pkey";
ALTER TABLE "circles" RENAME CONSTRAINT "interest_groups_creatorId_fkey" TO "circles_creatorId_fkey";
ALTER INDEX "interest_groups_topic_idx" RENAME TO "circles_topic_idx";

ALTER TABLE "group_members" RENAME TO "circle_members";
ALTER TABLE "circle_members" RENAME COLUMN "groupId" TO "circleId";
ALTER TABLE "circle_members" RENAME CONSTRAINT "group_members_pkey" TO "circle_members_pkey";
ALTER TABLE "circle_members" RENAME CONSTRAINT "group_members_groupId_fkey" TO "circle_members_circleId_fkey";
ALTER TABLE "circle_members" RENAME CONSTRAINT "group_members_userId_fkey" TO "circle_members_userId_fkey";
ALTER INDEX "group_members_groupId_userId_key" RENAME TO "circle_members_circleId_userId_key";
ALTER INDEX "group_members_userId_idx" RENAME TO "circle_members_userId_idx";

ALTER TABLE "community_posts" RENAME COLUMN "groupId" TO "circleId";
ALTER TABLE "community_posts" RENAME CONSTRAINT "community_posts_groupId_fkey" TO "community_posts_circleId_fkey";
ALTER INDEX "community_posts_groupId_createdAt_idx" RENAME TO "community_posts_circleId_createdAt_idx";

-- Simulated circles are written again on the next sandbox start, with the new topics
DELETE FROM "circles" WHERE "isDemo";

UPDATE "circles" SET "topic" = CASE
  WHEN "topic" IN ('Travel', 'Hoteling') THEN 'Budget travel'
  WHEN "topic" = 'Housing' THEN 'Home'
  ELSE 'Everyday saving' END;
UPDATE "community_posts" p SET "topic" = c."topic" FROM "circles" c WHERE p."circleId" = c."id";

-- Carry over savings circles made by real members
INSERT INTO "circles" ("id", "name", "topic", "description", "creatorId", "createdAt")
SELECT "id", "name", 'Everyday saving', "description", "userId", "createdAt"
FROM "communities" WHERE NOT "isDemo" AND "isPublic";
INSERT INTO "circle_members" ("id", "circleId", "userId", "joinedAt")
SELECT m."id", m."communityId", m."userId", m."joinedAt"
FROM "community_members" m JOIN "circles" c ON c."id" = m."communityId";

DROP TABLE "community_contributions";
DROP TABLE "community_members";
DROP TABLE "communities";

-- Peer lending is on hold. An administrator can switch it back on.
UPDATE "feature_flags" SET "enabled" = false WHERE "key" IN ('lending.sandbox', 'lending.demo-peers');

-- AlterTable
ALTER TABLE "users" ADD COLUMN "nickname" TEXT,
ADD COLUMN "termsAcceptedAt" TIMESTAMP(3),
ADD COLUMN "rulesAcceptedAt" TIMESTAMP(3),
ADD COLUMN "postingBannedAt" TIMESTAMP(3);
ALTER TABLE "community_posts" ADD COLUMN "hiddenAt" TIMESTAMP(3);
ALTER TABLE "community_replies" ADD COLUMN "hiddenAt" TIMESTAMP(3);
ALTER TABLE "circles" ADD COLUMN "hiddenAt" TIMESTAMP(3);
ALTER TABLE "accounts" ADD COLUMN "balanceAt" TIMESTAMP(3);
ALTER TABLE "transactions" ADD COLUMN "accountHint" TEXT,
ADD COLUMN "originalAmount" DECIMAL(12,2),
ADD COLUMN "originalCurrency" TEXT;

-- CreateTable
CREATE TABLE "user_blocks" (
    "id" TEXT NOT NULL,
    "blockerId" TEXT NOT NULL,
    "blockedId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_blocks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "content_reports" (
    "id" TEXT NOT NULL,
    "reporterId" TEXT NOT NULL,
    "targetType" TEXT NOT NULL,
    "targetId" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "details" TEXT,
    "status" TEXT NOT NULL DEFAULT 'OPEN',
    "resolvedBy" TEXT,
    "resolvedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "content_reports_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "capture_devices" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "installId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "lastSeenAt" TIMESTAMP(3),
    "revokedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "capture_devices_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payment_evidence" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "transactionId" TEXT,
    "eventId" TEXT NOT NULL,
    "channel" TEXT NOT NULL,
    "sender" TEXT NOT NULL,
    "ref" TEXT,
    "outcome" TEXT NOT NULL,
    "occurredAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "payment_evidence_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "user_blocks_blockedId_idx" ON "user_blocks"("blockedId");
CREATE UNIQUE INDEX "user_blocks_blockerId_blockedId_key" ON "user_blocks"("blockerId", "blockedId");
CREATE INDEX "content_reports_status_createdAt_idx" ON "content_reports"("status", "createdAt");
CREATE INDEX "content_reports_targetType_targetId_idx" ON "content_reports"("targetType", "targetId");
CREATE UNIQUE INDEX "content_reports_reporterId_targetType_targetId_key" ON "content_reports"("reporterId", "targetType", "targetId");
CREATE UNIQUE INDEX "capture_devices_tokenHash_key" ON "capture_devices"("tokenHash");
CREATE UNIQUE INDEX "capture_devices_userId_installId_key" ON "capture_devices"("userId", "installId");
CREATE INDEX "payment_evidence_transactionId_idx" ON "payment_evidence"("transactionId");
CREATE INDEX "payment_evidence_userId_createdAt_idx" ON "payment_evidence"("userId", "createdAt");
CREATE UNIQUE INDEX "payment_evidence_userId_eventId_key" ON "payment_evidence"("userId", "eventId");
ALTER TABLE "user_blocks" ADD CONSTRAINT "user_blocks_blockerId_fkey" FOREIGN KEY ("blockerId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "user_blocks" ADD CONSTRAINT "user_blocks_blockedId_fkey" FOREIGN KEY ("blockedId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "content_reports" ADD CONSTRAINT "content_reports_reporterId_fkey" FOREIGN KEY ("reporterId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "capture_devices" ADD CONSTRAINT "capture_devices_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "payment_evidence" ADD CONSTRAINT "payment_evidence_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "payment_evidence" ADD CONSTRAINT "payment_evidence_transactionId_fkey" FOREIGN KEY ("transactionId") REFERENCES "transactions"("id") ON DELETE SET NULL ON UPDATE CASCADE;
