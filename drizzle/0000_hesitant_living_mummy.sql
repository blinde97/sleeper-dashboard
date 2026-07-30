CREATE TABLE IF NOT EXISTS "league_seasons" (
	"league_id" text PRIMARY KEY NOT NULL,
	"season" integer NOT NULL,
	"name" text NOT NULL,
	"previous_league_id" text,
	"total_rosters" integer NOT NULL,
	"status" text,
	"settings" jsonb
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "managers" (
	"user_id" text PRIMARY KEY NOT NULL,
	"username" text,
	"display_name" text
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "matchups" (
	"id" serial PRIMARY KEY NOT NULL,
	"league_id" text NOT NULL,
	"week" integer NOT NULL,
	"roster_id" integer NOT NULL,
	"matchup_id" integer,
	"points" numeric(8, 2) DEFAULT '0' NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "playoff_results" (
	"id" serial PRIMARY KEY NOT NULL,
	"league_id" text NOT NULL,
	"round" integer NOT NULL,
	"match_id" integer NOT NULL,
	"roster_id_1" integer,
	"roster_id_2" integer,
	"winner_roster_id" integer,
	"loser_roster_id" integer,
	"placement" integer
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "rosters" (
	"id" serial PRIMARY KEY NOT NULL,
	"league_id" text NOT NULL,
	"roster_id" integer NOT NULL,
	"manager_id" text,
	"team_name" text,
	"wins" integer DEFAULT 0 NOT NULL,
	"losses" integer DEFAULT 0 NOT NULL,
	"ties" integer DEFAULT 0 NOT NULL,
	"fpts" numeric(8, 2) DEFAULT '0' NOT NULL,
	"fpts_against" numeric(8, 2) DEFAULT '0' NOT NULL,
	"final_placement" integer
);
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "matchups" ADD CONSTRAINT "matchups_league_id_league_seasons_league_id_fk" FOREIGN KEY ("league_id") REFERENCES "public"."league_seasons"("league_id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "playoff_results" ADD CONSTRAINT "playoff_results_league_id_league_seasons_league_id_fk" FOREIGN KEY ("league_id") REFERENCES "public"."league_seasons"("league_id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "rosters" ADD CONSTRAINT "rosters_league_id_league_seasons_league_id_fk" FOREIGN KEY ("league_id") REFERENCES "public"."league_seasons"("league_id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "rosters" ADD CONSTRAINT "rosters_manager_id_managers_user_id_fk" FOREIGN KEY ("manager_id") REFERENCES "public"."managers"("user_id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "matchups_league_week_roster_unique" ON "matchups" USING btree ("league_id","week","roster_id");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "rosters_league_roster_unique" ON "rosters" USING btree ("league_id","roster_id");