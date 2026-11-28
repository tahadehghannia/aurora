-- Fuzzy, accent-insensitive search over titles and names.
--
-- pg_trgm gives typo tolerance ("interstelar" -> "Interstellar") and partial
-- matching; unaccent folds accents so "Bjork" finds "Björk". unaccent() itself
-- is only STABLE, so it is wrapped in an IMMUTABLE function that can back an
-- index. The indexes let similarity search run on the index rather than
-- scanning every row on each keystroke.
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS unaccent;

CREATE OR REPLACE FUNCTION aurora_search_norm(value text)
  RETURNS text
  LANGUAGE sql
  IMMUTABLE
  PARALLEL SAFE
  STRICT
AS $$ SELECT lower(public.unaccent('public.unaccent'::regdictionary, value)) $$;

CREATE INDEX IF NOT EXISTS "movies_title_trgm_idx" ON "movies" USING gin (aurora_search_norm("title") gin_trgm_ops);
CREATE INDEX IF NOT EXISTS "movies_director_trgm_idx" ON "movies" USING gin (aurora_search_norm("director") gin_trgm_ops);
CREATE INDEX IF NOT EXISTS "tv_shows_title_trgm_idx" ON "tv_shows" USING gin (aurora_search_norm("title") gin_trgm_ops);
CREATE INDEX IF NOT EXISTS "tv_shows_creator_trgm_idx" ON "tv_shows" USING gin (aurora_search_norm("creator") gin_trgm_ops);
CREATE INDEX IF NOT EXISTS "episodes_title_trgm_idx" ON "episodes" USING gin (aurora_search_norm("title") gin_trgm_ops);
CREATE INDEX IF NOT EXISTS "artists_name_trgm_idx" ON "artists" USING gin (aurora_search_norm("name") gin_trgm_ops);
CREATE INDEX IF NOT EXISTS "albums_title_trgm_idx" ON "albums" USING gin (aurora_search_norm("title") gin_trgm_ops);
CREATE INDEX IF NOT EXISTS "songs_title_trgm_idx" ON "songs" USING gin (aurora_search_norm("title") gin_trgm_ops);
