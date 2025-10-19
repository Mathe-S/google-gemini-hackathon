CREATE TABLE "google-gemini-hackathon-2_person" (
	"id" varchar(256) PRIMARY KEY NOT NULL,
	"userId" varchar(256) NOT NULL,
	"name" varchar(256) NOT NULL,
	"faceDescriptors" jsonb NOT NULL,
	"dateAdded" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"lastSeen" timestamp with time zone,
	"email" varchar(256),
	"phone" varchar(50),
	"role" varchar(256),
	"company" varchar(256),
	"notes" text,
	"createdAt" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updatedAt" timestamp with time zone
);
--> statement-breakpoint
CREATE INDEX "person_user_id_idx" ON "google-gemini-hackathon-2_person" USING btree ("userId");--> statement-breakpoint
CREATE INDEX "person_name_idx" ON "google-gemini-hackathon-2_person" USING btree ("name");--> statement-breakpoint
CREATE INDEX "person_date_added_idx" ON "google-gemini-hackathon-2_person" USING btree ("dateAdded");