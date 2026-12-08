-- Part-day office closures (Kieran, Dec 2026: "on Christmas Eve and New
-- Year's Eve we close at 1:00"). Both times blank = closed all day, as
-- before; both set = closed only from start_time to end_time that day.
-- lib/closures.js. Safe to run more than once.

ALTER TABLE "OfficeClosures" ADD COLUMN IF NOT EXISTS start_time TIME;
ALTER TABLE "OfficeClosures" ADD COLUMN IF NOT EXISTS end_time TIME;

DO $$ BEGIN
  ALTER TABLE "OfficeClosures" ADD CONSTRAINT officeclosures_times_check
    CHECK ((start_time IS NULL AND end_time IS NULL) OR (start_time IS NOT NULL AND end_time IS NOT NULL AND start_time < end_time));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
