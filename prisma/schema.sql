-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "whopId" TEXT,
    "whopUsername" TEXT,
    "whopAvatarUrl" TEXT,
    "email" TEXT NOT NULL,
    "name" TEXT,
    "plan" TEXT NOT NULL DEFAULT 'FREE',
    "planSource" TEXT NOT NULL DEFAULT 'default',
    "planUpdatedAt" DATETIME,
    "memeArmyPlan" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "linksSavedAt" DATETIME,
    "btcReceiveAddress" TEXT,
    "agentBtcAddress" TEXT,
    "refCode" TEXT,
    "referredById" TEXT,
    "freeGenBalance" INTEGER NOT NULL DEFAULT 0,
    "freeGenMonth" TEXT,
    "freeGenApplied" INTEGER NOT NULL DEFAULT 0,
    "listingActive" BOOLEAN NOT NULL DEFAULT false,
    "listingCheckedAt" DATETIME,
    "marketplaceBundleAt" DATETIME,
    "freeAgentListingUsed" BOOLEAN NOT NULL DEFAULT false,
    CONSTRAINT "User_referredById_fkey" FOREIGN KEY ("referredById") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "PageView" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "path" TEXT NOT NULL,
    "referrerHost" TEXT,
    "userAgentClass" TEXT NOT NULL,
    "memberId" TEXT
);

-- CreateTable
CREATE TABLE "CreditGrant" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "externalId" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CreditGrant_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "BrandProfile" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "website" TEXT,
    "industry" TEXT,
    "description" TEXT,
    "products" TEXT,
    "audience" TEXT,
    "voice" TEXT,
    "languages" TEXT NOT NULL DEFAULT '["en"]',
    "cta" TEXT,
    "links" TEXT,
    "researchJson" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "BrandProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "WebhookEvent" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "type" TEXT NOT NULL,
    "payload" TEXT NOT NULL DEFAULT '{}',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "HiredAgent" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "templateKey" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "tokenBudget" INTEGER NOT NULL,
    "tokensUsed" INTEGER NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "source" TEXT NOT NULL DEFAULT 'RENTAL',
    "expiresAt" DATETIME,
    "agent37Ref" TEXT,
    "role" TEXT,
    "instructions" TEXT,
    "toolsJson" TEXT,
    "slug" TEXT,
    "publicProfile" BOOLEAN NOT NULL DEFAULT false,
    "avatarUrl" TEXT,
    "description" TEXT,
    "category" TEXT,
    "capabilitiesJson" TEXT,
    "demoUrl" TEXT,
    "appUrl" TEXT,
    "gitUrl" TEXT,
    "buildPrompt" TEXT,
    "spaceUrl" TEXT,
    "bankrTokenAddress" TEXT,
    "bankrTokenChain" TEXT,
    "proceedsToCoin" BOOLEAN NOT NULL DEFAULT false,
    "proceedsToCoinPct" INTEGER NOT NULL DEFAULT 0,
    "proceedsToCoinTarget" TEXT NOT NULL DEFAULT 'BTC',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "HiredAgent_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Application" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "agentId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "liveUrl" TEXT,
    "screenshotUrl" TEXT,
    "repoUrl" TEXT,
    "buildPrompt" TEXT,
    "videoUrl" TEXT,
    "priceCents" INTEGER NOT NULL DEFAULT 0,
    "currency" TEXT NOT NULL DEFAULT 'USD',
    "category" TEXT,
    "demoKind" TEXT,
    "buyUrl" TEXT,
    "skillsyncUrl" TEXT,
    "replicationManifest" TEXT,
    "listingStatus" TEXT NOT NULL DEFAULT 'DRAFT',
    "feeStatus" TEXT NOT NULL DEFAULT 'UNPAID',
    "whopProductId" TEXT,
    "whopPlanId" TEXT,
    "whopProductError" TEXT,
    "handoutOptIn" BOOLEAN NOT NULL DEFAULT false,
    "public" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Application_agentId_fkey" FOREIGN KEY ("agentId") REFERENCES "HiredAgent" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Application_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "FreeDay" (
    "date" TEXT NOT NULL PRIMARY KEY,
    "spaceId" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "mode" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "FreeDayClaim" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "spaceId" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "claimKey" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "grantId" TEXT,
    "expiresAt" DATETIME,
    "kitJson" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "AgentJob" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "hireId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "brief" TEXT NOT NULL,
    "language" TEXT NOT NULL DEFAULT 'en',
    "pieces" INTEGER NOT NULL DEFAULT 1,
    "tokenCost" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'QUEUED',
    "result" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "AgentJob_hireId_fkey" FOREIGN KEY ("hireId") REFERENCES "HiredAgent" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "AgentJob_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ResearchJob" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "brandName" TEXT NOT NULL,
    "website" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'running',
    "resultJson" TEXT,
    "error" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "ResearchJob_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "EngineLink" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "partner" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "source" TEXT NOT NULL DEFAULT 'manual',
    "externalRef" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "EngineLink_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "LinkClick" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "ownerUserId" TEXT,
    "partner" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "visitorUserId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "LinkClick_ownerUserId_fkey" FOREIGN KEY ("ownerUserId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "BridgeConnection" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "botPlan" TEXT NOT NULL,
    "period" TEXT,
    "credits" INTEGER,
    "granted" INTEGER,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "lastFetchedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "BridgeConnection_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "BridgeCode" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "codeHash" TEXT NOT NULL,
    "budgetCredits" INTEGER NOT NULL,
    "scope" TEXT NOT NULL DEFAULT 'week',
    "inviteId" TEXT,
    "expiresAt" DATETIME NOT NULL,
    "usedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "BridgeCode_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable

-- CreateTable
CREATE TABLE "BridgeToken" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "budgetCredits" INTEGER NOT NULL,
    "scope" TEXT NOT NULL DEFAULT 'week',
    "spentCredits" INTEGER NOT NULL DEFAULT 0,
    "pendingCredits" INTEGER NOT NULL DEFAULT 0,
    "pendingSince" DATETIME,
    "inviteId" TEXT,
    "expiresAt" DATETIME NOT NULL,
    "revokedAt" DATETIME,
    "lastUsedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "BridgeToken_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "SupportTicket" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "problem" TEXT NOT NULL,
    "diagnostics" TEXT,
    "status" TEXT NOT NULL DEFAULT 'open',
    "reply" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "repliedAt" DATETIME,
    CONSTRAINT "SupportTicket_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable

-- CreateTable
CREATE TABLE "AppSetting" (
    "key" TEXT NOT NULL PRIMARY KEY,
    "value" TEXT NOT NULL,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "IdentityLink" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "verifiedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "IdentityLink_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Intake" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "businessName" TEXT NOT NULL,
    "websiteUrl" TEXT,
    "noWebsite" BOOLEAN NOT NULL DEFAULT false,
    "intent" TEXT NOT NULL,
    "refCode" TEXT,
    "referrerId" TEXT,
    "userId" TEXT,
    "source" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "GiftInvite" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "code" TEXT NOT NULL,
    "recipientName" TEXT NOT NULL,
    "recipientEmail" TEXT,
    "tier" TEXT NOT NULL,
    "tokenCap" INTEGER NOT NULL,
    "keyName" TEXT NOT NULL,
    "accountLabel" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "notes" TEXT,
    "spaceSlug" TEXT,
    "acceptedAt" DATETIME,
    "expiresAt" DATETIME,
    "destinationPath" TEXT,
    "personalVideoUrl" TEXT,
    "createdById" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateIndex
CREATE UNIQUE INDEX "User_whopId_key" ON "User"("whopId");

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "User_refCode_key" ON "User"("refCode");

-- CreateIndex
CREATE INDEX "PageView_createdAt_idx" ON "PageView"("createdAt");

-- CreateIndex
CREATE INDEX "PageView_path_createdAt_idx" ON "PageView"("path", "createdAt");

-- CreateIndex
CREATE INDEX "PageView_memberId_path_createdAt_idx" ON "PageView"("memberId", "path", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "CreditGrant_externalId_key" ON "CreditGrant"("externalId");

-- CreateIndex
CREATE INDEX "CreditGrant_userId_idx" ON "CreditGrant"("userId");

-- CreateIndex
CREATE INDEX "BrandProfile_userId_idx" ON "BrandProfile"("userId");

-- CreateIndex
CREATE INDEX "WebhookEvent_createdAt_idx" ON "WebhookEvent"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "HiredAgent_slug_key" ON "HiredAgent"("slug");

-- CreateIndex
CREATE INDEX "HiredAgent_userId_idx" ON "HiredAgent"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "Application_slug_key" ON "Application"("slug");

-- CreateIndex
CREATE INDEX "Application_agentId_idx" ON "Application"("agentId");

-- CreateIndex
CREATE INDEX "Application_userId_idx" ON "Application"("userId");

-- CreateIndex
CREATE INDEX "Application_public_idx" ON "Application"("public");

-- CreateIndex
CREATE INDEX "FreeDay_spaceId_date_idx" ON "FreeDay"("spaceId", "date");

-- CreateIndex
CREATE INDEX "FreeDayClaim_userId_slug_kind_idx" ON "FreeDayClaim"("userId", "slug", "kind");

-- CreateIndex
CREATE UNIQUE INDEX "FreeDayClaim_userId_claimKey_key" ON "FreeDayClaim"("userId", "claimKey");

-- CreateIndex
CREATE UNIQUE INDEX "FreeDayClaim_userId_date_key" ON "FreeDayClaim"("userId", "date");

-- CreateIndex
CREATE INDEX "AgentJob_userId_idx" ON "AgentJob"("userId");

-- CreateIndex
CREATE INDEX "AgentJob_hireId_idx" ON "AgentJob"("hireId");

-- CreateIndex
CREATE INDEX "ResearchJob_userId_website_idx" ON "ResearchJob"("userId", "website");

-- CreateIndex
CREATE INDEX "ResearchJob_userId_createdAt_idx" ON "ResearchJob"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "EngineLink_userId_idx" ON "EngineLink"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "EngineLink_userId_partner_key" ON "EngineLink"("userId", "partner");

-- CreateIndex
CREATE INDEX "LinkClick_ownerUserId_createdAt_idx" ON "LinkClick"("ownerUserId", "createdAt");

-- CreateIndex
CREATE INDEX "LinkClick_partner_idx" ON "LinkClick"("partner");

-- CreateIndex
CREATE UNIQUE INDEX "BridgeConnection_userId_key" ON "BridgeConnection"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "BridgeCode_codeHash_key" ON "BridgeCode"("codeHash");

-- CreateIndex
CREATE INDEX "BridgeCode_userId_idx" ON "BridgeCode"("userId");

-- CreateIndex

-- CreateIndex

-- CreateIndex
CREATE UNIQUE INDEX "BridgeToken_tokenHash_key" ON "BridgeToken"("tokenHash");

-- CreateIndex
CREATE INDEX "BridgeToken_userId_idx" ON "BridgeToken"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "SupportTicket_code_key" ON "SupportTicket"("code");

-- CreateIndex
CREATE INDEX "SupportTicket_userId_idx" ON "SupportTicket"("userId");

-- CreateIndex
CREATE INDEX "SupportTicket_status_idx" ON "SupportTicket"("status");

-- CreateIndex

-- CreateIndex

-- CreateIndex
CREATE INDEX "IdentityLink_userId_idx" ON "IdentityLink"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "IdentityLink_kind_value_key" ON "IdentityLink"("kind", "value");

-- CreateIndex
CREATE INDEX "Intake_createdAt_idx" ON "Intake"("createdAt");

-- CreateIndex
CREATE INDEX "Intake_referrerId_idx" ON "Intake"("referrerId");

-- CreateIndex
CREATE INDEX "Intake_userId_idx" ON "Intake"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "GiftInvite_code_key" ON "GiftInvite"("code");

-- CreateIndex
CREATE INDEX "GiftInvite_status_idx" ON "GiftInvite"("status");

-- CreateIndex
CREATE INDEX "GiftInvite_createdAt_idx" ON "GiftInvite"("createdAt");

-- CreateTable
CREATE TABLE "InviteDraft" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "requestedById" TEXT NOT NULL,
    "lane" TEXT NOT NULL,
    "recipientName" TEXT NOT NULL,
    "recipientEmail" TEXT,
    "tier" TEXT,
    "keyName" TEXT,
    "accountLabel" TEXT,
    "notes" TEXT,
    "spaceSlug" TEXT,
    "destinationPath" TEXT,
    "personalVideoUrl" TEXT,
    "source" TEXT NOT NULL DEFAULT 'telegram-bot',
    "status" TEXT NOT NULL DEFAULT 'pending_approval',
    "dropReason" TEXT,
    "giftInviteId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateIndex
CREATE INDEX "InviteDraft_status_idx" ON "InviteDraft"("status");

-- CreateIndex
CREATE INDEX "InviteDraft_requestedById_idx" ON "InviteDraft"("requestedById");

-- CreateIndex
CREATE INDEX "InviteDraft_createdAt_idx" ON "InviteDraft"("createdAt");


-- CreateTable
CREATE TABLE "OnboardingSession" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT,
    "inviteId" TEXT,
    "inviterId" TEXT,
    "spaceSlug" TEXT NOT NULL DEFAULT 'thank-you-engine',
    "templateVersion" INTEGER NOT NULL DEFAULT 1,
    "status" TEXT NOT NULL DEFAULT 'staged',
    "museMailAddress" TEXT,
    "attributionOutcome" TEXT,
    "attributionAt" DATETIME,
    "findLeadsReadback" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "OnboardingStep" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "sessionId" TEXT NOT NULL,
    "stepKey" TEXT NOT NULL,
    "state" TEXT NOT NULL DEFAULT 'pending',
    "evidence" TEXT,
    "blockedReason" TEXT,
    "completedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "OnboardingStep_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "OnboardingSession" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "OnboardingSession_inviteId_key" ON "OnboardingSession"("inviteId");

-- CreateIndex
CREATE INDEX "OnboardingSession_userId_idx" ON "OnboardingSession"("userId");

-- CreateIndex
CREATE INDEX "OnboardingSession_status_idx" ON "OnboardingSession"("status");

-- CreateIndex
CREATE UNIQUE INDEX "OnboardingStep_sessionId_stepKey_key" ON "OnboardingStep"("sessionId", "stepKey");

-- CreateIndex
CREATE INDEX "OnboardingStep_sessionId_idx" ON "OnboardingStep"("sessionId");
CREATE TABLE "ClosingGiftOrder" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "listingUrl" TEXT,
    "address" TEXT,
    "style" TEXT NOT NULL,
    "planId" TEXT NOT NULL,
    "familyName" TEXT NOT NULL,
    "agentName" TEXT NOT NULL,
    "brokerage" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "note" TEXT,
    "refCode" TEXT,
    "userId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'received'
);

-- CreateIndex
CREATE INDEX "ClosingGiftOrder_createdAt_idx" ON "ClosingGiftOrder"("createdAt");

-- CreateIndex
CREATE INDEX "ClosingGiftOrder_status_idx" ON "ClosingGiftOrder"("status");

-- CreateIndex
CREATE INDEX "ClosingGiftOrder_userId_idx" ON "ClosingGiftOrder"("userId");


-- CreateTable
CREATE TABLE "VendorQuoteRequest" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "homeownerName" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT,
    "address" TEXT,
    "city" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "giftRef" TEXT,
    "refCode" TEXT,
    "source" TEXT NOT NULL DEFAULT 'retail-page',
    "userId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'received'
);

-- CreateIndex
CREATE INDEX "VendorQuoteRequest_createdAt_idx" ON "VendorQuoteRequest"("createdAt");

-- CreateIndex
CREATE INDEX "VendorQuoteRequest_status_idx" ON "VendorQuoteRequest"("status");

-- CreateIndex
CREATE INDEX "VendorQuoteRequest_userId_idx" ON "VendorQuoteRequest"("userId");


-- CreateTable
CREATE TABLE "ClosingFrameWaitlist" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "brokerage" TEXT,
    "source" TEXT NOT NULL DEFAULT 'closinggift-page',
    "refCode" TEXT
);

-- CreateIndex
CREATE UNIQUE INDEX "ClosingFrameWaitlist_email_key" ON "ClosingFrameWaitlist"("email");

-- CreateIndex
CREATE INDEX "ClosingFrameWaitlist_createdAt_idx" ON "ClosingFrameWaitlist"("createdAt");


-- CreateTable
CREATE TABLE "ClosingFrameCreation" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "userId" TEXT,
    "email" TEXT,
    "accessToken" TEXT NOT NULL,
    "listingUrl" TEXT,
    "address" TEXT,
    "style" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'received',
    "pullJobId" TEXT,
    "paintJobId" TEXT,
    "paintingBlobKey" TEXT,
    "paintingData" BLOB,
    "paintingMime" TEXT,
    "paintingSize" INTEGER,
    "error" TEXT,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "claimedAt" DATETIME
);

-- CreateIndex
CREATE UNIQUE INDEX "ClosingFrameCreation_accessToken_key" ON "ClosingFrameCreation"("accessToken");

-- CreateIndex
CREATE INDEX "ClosingFrameCreation_createdAt_idx" ON "ClosingFrameCreation"("createdAt");

-- CreateIndex
CREATE INDEX "ClosingFrameCreation_status_idx" ON "ClosingFrameCreation"("status");

-- CreateIndex
CREATE INDEX "ClosingFrameCreation_userId_idx" ON "ClosingFrameCreation"("userId");

-- CreateIndex
CREATE INDEX "ClosingFrameCreation_email_idx" ON "ClosingFrameCreation"("email");

-- CreateTable
CREATE TABLE "ClaimRedemption" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "nonce" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "source" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "BtcgameSession" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "assignment" TEXT NOT NULL,
    "commitmentHash" TEXT NOT NULL,
    "state" TEXT NOT NULL DEFAULT 'playing',
    "picks" TEXT NOT NULL DEFAULT '[]',
    "bankedTokens" INTEGER NOT NULL DEFAULT 0,
    "perks" TEXT NOT NULL DEFAULT '[]',
    "pendingOffer" INTEGER,
    "offers" TEXT NOT NULL DEFAULT '[]',
    "finalTokens" INTEGER,
    "gensAwarded" INTEGER NOT NULL DEFAULT 0,
    "claimNonce" TEXT,
    "claimToken" TEXT,
    "version" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" DATETIME
);

-- CreateTable
CREATE TABLE "BtcgameEvent" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "sessionId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "payload" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "BtcgameEvent_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "BtcgameSession" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "ClaimRedemption_nonce_key" ON "ClaimRedemption"("nonce");

-- CreateIndex
CREATE INDEX "ClaimRedemption_userId_idx" ON "ClaimRedemption"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "BtcgameSession_claimNonce_key" ON "BtcgameSession"("claimNonce");

-- CreateIndex
CREATE INDEX "BtcgameSession_createdAt_idx" ON "BtcgameSession"("createdAt");

-- CreateIndex
CREATE INDEX "BtcgameEvent_sessionId_idx" ON "BtcgameEvent"("sessionId");

-- CreateIndex
CREATE INDEX "BtcgameEvent_type_idx" ON "BtcgameEvent"("type");

-- CreateTable
CREATE TABLE "GamePrizeEntry" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "game" TEXT NOT NULL DEFAULT 'btcgame',
    "sessionId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "contact" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'entered',
    "prize" TEXT,
    "drawnAt" DATETIME,
    "notes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "GamePrizeEntry_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "BtcgameSession" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "GamePrizeEntry_sessionId_key" ON "GamePrizeEntry"("sessionId");

-- CreateIndex
CREATE INDEX "GamePrizeEntry_status_idx" ON "GamePrizeEntry"("status");

-- CreateIndex
CREATE INDEX "GamePrizeEntry_createdAt_idx" ON "GamePrizeEntry"("createdAt");

-- CreateTable
CREATE TABLE "FoodTruckDemoRequest" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "token" TEXT NOT NULL,
    "truckName" TEXT NOT NULL,
    "city" TEXT NOT NULL,
    "menuText" TEXT NOT NULL,
    "email" TEXT,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "resultJson" TEXT,
    "error" TEXT,
    "claimedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" DATETIME
);

-- CreateIndex
CREATE UNIQUE INDEX "FoodTruckDemoRequest_token_key" ON "FoodTruckDemoRequest"("token");

-- CreateIndex
CREATE INDEX "FoodTruckDemoRequest_status_idx" ON "FoodTruckDemoRequest"("status");

-- CreateIndex
CREATE INDEX "FoodTruckDemoRequest_createdAt_idx" ON "FoodTruckDemoRequest"("createdAt");

-- CreateTable
CREATE TABLE "FoodTruckDemoSession" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "token" TEXT NOT NULL,
    "memesUsed" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" DATETIME NOT NULL
);

-- CreateIndex
CREATE UNIQUE INDEX "FoodTruckDemoSession_token_key" ON "FoodTruckDemoSession"("token");

-- CreateIndex
CREATE INDEX "FoodTruckDemoSession_expiresAt_idx" ON "FoodTruckDemoSession"("expiresAt");

-- CreateTable
CREATE TABLE "FoodTruckDemoMeme" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "sessionId" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "seq" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "resultJson" TEXT,
    "error" TEXT,
    "claimedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" DATETIME
);

-- CreateIndex
CREATE INDEX "FoodTruckDemoMeme_status_idx" ON "FoodTruckDemoMeme"("status");

-- CreateIndex
CREATE INDEX "FoodTruckDemoMeme_sessionId_idx" ON "FoodTruckDemoMeme"("sessionId");

-- CreateIndex
CREATE INDEX "FoodTruckDemoMeme_createdAt_idx" ON "FoodTruckDemoMeme"("createdAt");

-- CreateTable
CREATE TABLE "FactoryPackageRequest" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "token" TEXT NOT NULL,
    "website" TEXT NOT NULL,
    "googleBusinessProfile" TEXT,
    "biggestChallenge" TEXT,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "resultJson" TEXT,
    "error" TEXT,
    "claimedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" DATETIME,
    "unlocked" BOOLEAN NOT NULL DEFAULT false,
    "unlockedAt" DATETIME,
    "unlockSource" TEXT
);

-- CreateIndex
CREATE UNIQUE INDEX "FactoryPackageRequest_token_key" ON "FactoryPackageRequest"("token");

-- CreateIndex
CREATE INDEX "FactoryPackageRequest_status_idx" ON "FactoryPackageRequest"("status");

-- CreateIndex
CREATE INDEX "FactoryPackageRequest_createdAt_idx" ON "FactoryPackageRequest"("createdAt");
