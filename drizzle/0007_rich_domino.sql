ALTER TABLE "google-gemini-hackathon-2_user" ADD COLUMN "telegramConnectionToken" varchar(16);--> statement-breakpoint
ALTER TABLE "google-gemini-hackathon-2_user" ADD COLUMN "telegramConnectionTokenExpiry" timestamp with time zone;--> statement-breakpoint
CREATE INDEX "telegram_connection_token_idx" ON "google-gemini-hackathon-2_user" USING btree ("telegramConnectionToken");--> statement-breakpoint
ALTER TABLE "google-gemini-hackathon-2_user" ADD CONSTRAINT "google-gemini-hackathon-2_user_telegramConnectionToken_unique" UNIQUE("telegramConnectionToken");