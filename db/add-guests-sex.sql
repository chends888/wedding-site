-- Record each guest's sex on the guest list.
-- Apply this on the live Supabase database. The app repo cannot change
-- the hosted schema by itself.
--
-- Existing rows stay NULL until an admin sets Female or Male on /admin.
-- The RSVP form does not collect sex.

ALTER TABLE guests
  ADD COLUMN IF NOT EXISTS sex text;

ALTER TABLE guests
  DROP CONSTRAINT IF EXISTS guests_sex_check;

ALTER TABLE guests
  ADD CONSTRAINT guests_sex_check
  CHECK (sex IS NULL OR sex IN ('female', 'male'));
