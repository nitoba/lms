ALTER TABLE "courses"."courses"
ADD COLUMN IF NOT EXISTS "search_vector" tsvector;

CREATE OR REPLACE FUNCTION courses.update_search_vector() RETURNS trigger AS $$
BEGIN
  NEW.search_vector :=
    setweight(to_tsvector('portuguese', coalesce(NEW.title, '')), 'A') ||
    setweight(to_tsvector('portuguese', coalesce(NEW.short_description, '')), 'B') ||
    setweight(to_tsvector('portuguese', coalesce(NEW.description, '')), 'C');
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS tsvector_update ON courses.courses;

CREATE TRIGGER tsvector_update
BEFORE INSERT OR UPDATE ON courses.courses
FOR EACH ROW EXECUTE FUNCTION courses.update_search_vector();

CREATE INDEX IF NOT EXISTS idx_courses_search
ON courses.courses USING GIN(search_vector);

UPDATE courses.courses
SET search_vector =
  setweight(to_tsvector('portuguese', coalesce(title, '')), 'A') ||
  setweight(to_tsvector('portuguese', coalesce(short_description, '')), 'B') ||
  setweight(to_tsvector('portuguese', coalesce(description, '')), 'C')
WHERE search_vector IS NULL;
