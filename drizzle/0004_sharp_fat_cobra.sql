CREATE TABLE "google-gemini-hackathon-2_user" (
	"id" varchar(256) PRIMARY KEY NOT NULL,
	"email" varchar(256) NOT NULL,
	"firstName" varchar(256),
	"lastName" varchar(256),
	"imageUrl" text,
	"createdAt" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updatedAt" timestamp with time zone
);
--> statement-breakpoint
CREATE INDEX "email_idx" ON "google-gemini-hackathon-2_user" USING btree ("email");