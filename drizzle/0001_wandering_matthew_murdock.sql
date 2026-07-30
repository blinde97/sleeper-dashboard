CREATE TABLE IF NOT EXISTS "player_weeks" (
	"id" serial PRIMARY KEY NOT NULL,
	"league_id" text NOT NULL,
	"week" integer NOT NULL,
	"roster_id" integer NOT NULL,
	"player_id" text NOT NULL,
	"started" boolean DEFAULT false NOT NULL,
	"points" numeric(6, 2) DEFAULT '0' NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "players" (
	"player_id" text PRIMARY KEY NOT NULL,
	"full_name" text,
	"position" text,
	"team" text
);
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "player_weeks" ADD CONSTRAINT "player_weeks_league_id_league_seasons_league_id_fk" FOREIGN KEY ("league_id") REFERENCES "public"."league_seasons"("league_id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "player_weeks_unique" ON "player_weeks" USING btree ("league_id","week","roster_id","player_id");