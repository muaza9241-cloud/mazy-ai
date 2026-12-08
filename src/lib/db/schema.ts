import {
  pgTable,
  pgEnum,
  text,
  boolean,
  timestamp,
  integer,
  uuid,
  jsonb,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";

// ---------------------------------------------------------------------------
// Enums
// ---------------------------------------------------------------------------

export const interviewModeEnum = pgEnum("interview_mode", [
  "prep",
  "mock",
  "tough",
]);

export const answerDepthEnum = pgEnum("answer_depth", [
  "short",
  "standard",
  "deep",
]);

export const voiceProviderEnum = pgEnum("voice_provider", [
  "groq_pipeline",
  "gemini_live",
]);

export const interviewStatusEnum = pgEnum("interview_status", [
  "created",
  "active",
  "completed",
  "abandoned",
]);

export const transcriptSpeakerEnum = pgEnum("transcript_speaker", [
  "user",
  "mazy",
  "system",
]);

// ---------------------------------------------------------------------------
// Better Auth Core Tables
// ---------------------------------------------------------------------------

export const users = pgTable("users", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const sessions = pgTable(
  "sessions",
  {
    id: text("id").primaryKey(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    token: text("token").notNull().unique(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
  },
  (table) => [index("sessions_user_id_idx").on(table.userId)]
);

export const accounts = pgTable(
  "accounts",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at", {
      withTimezone: true,
    }),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at", {
      withTimezone: true,
    }),
    scope: text("scope"),
    password: text("password"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("accounts_user_id_idx").on(table.userId)]
);

export const verifications = pgTable(
  "verifications",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("verifications_identifier_idx").on(table.identifier)]
);

// ---------------------------------------------------------------------------
// Mazy Domain Tables
// ---------------------------------------------------------------------------

export const interviews = pgTable(
  "interviews",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    targetRole: text("target_role").notNull().default("Software Engineering Intern"),
    mode: interviewModeEnum("mode").notNull().default("mock"),
    answerDepth: answerDepthEnum("answer_depth").notNull().default("standard"),
    provider: voiceProviderEnum("provider").notNull().default("groq_pipeline"),
    status: interviewStatusEnum("status").notNull().default("created"),
    startedAt: timestamp("started_at", { withTimezone: true }),
    endedAt: timestamp("ended_at", { withTimezone: true }),
    durationSeconds: integer("duration_seconds").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("interviews_user_created_idx").on(table.userId, table.createdAt)]
);

export const transcripts = pgTable(
  "transcripts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    interviewId: uuid("interview_id")
      .notNull()
      .references(() => interviews.id, { onDelete: "cascade" }),
    turnIndex: integer("turn_index").notNull(),
    speaker: transcriptSpeakerEnum("speaker").notNull(),
    content: text("content").notNull(),
    wasInterrupted: boolean("was_interrupted").notNull().default(false),
    startOffsetMs: integer("start_offset_ms"),
    endOffsetMs: integer("end_offset_ms"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("transcripts_interview_turn_uidx").on(
      table.interviewId,
      table.turnIndex
    ),
  ]
);

export interface RubricScores {
  technicalAccuracy: number;
  communication: number;
  structure: number;
  depth: number;
  clarity: number;
}

export const reports = pgTable(
  "reports",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    interviewId: uuid("interview_id")
      .notNull()
      .unique()
      .references(() => interviews.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    overallScore: integer("overall_score").notNull(),
    rubricScores: jsonb("rubric_scores").$type<RubricScores>().notNull(),
    summary: text("summary").notNull(),
    strengths: jsonb("strengths").$type<string[]>().notNull(),
    improvements: jsonb("improvements").$type<string[]>().notNull(),
    recommendedNextStep: text("recommended_next_step").notNull(),
    evaluatorModel: text("evaluator_model").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("reports_user_created_idx").on(table.userId, table.createdAt)]
);

export type User = typeof users.$inferSelect;
export type Interview = typeof interviews.$inferSelect;
export type NewInterview = typeof interviews.$inferInsert;
export type TranscriptTurn = typeof transcripts.$inferSelect;
export type Report = typeof reports.$inferSelect;
