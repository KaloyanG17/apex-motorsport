-- Full-text search for news (Postgres tsvector, kept in sync by trigger).
CREATE OR REPLACE FUNCTION news_article_search_vector_update() RETURNS trigger AS $$
BEGIN
  NEW."searchVector" :=
    setweight(to_tsvector('english', coalesce(NEW."title", '')), 'A') ||
    setweight(to_tsvector('english', coalesce(NEW."excerpt", '')), 'B');
  RETURN NEW;
END
$$ LANGUAGE plpgsql;

CREATE TRIGGER news_article_search_vector_trg
BEFORE INSERT OR UPDATE OF "title", "excerpt" ON "NewsArticle"
FOR EACH ROW EXECUTE FUNCTION news_article_search_vector_update();

CREATE INDEX "NewsArticle_searchVector_idx" ON "NewsArticle" USING GIN ("searchVector");

-- Trigram indexes for entity autocomplete.
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE INDEX "Driver_name_trgm_idx" ON "Driver" USING GIN ((("firstName" || ' ' || "lastName")) gin_trgm_ops);
CREATE INDEX "Team_name_trgm_idx" ON "Team" USING GIN ("name" gin_trgm_ops);
CREATE INDEX "Meeting_name_trgm_idx" ON "Meeting" USING GIN ("name" gin_trgm_ops);
CREATE INDEX "Circuit_name_trgm_idx" ON "Circuit" USING GIN ("name" gin_trgm_ops);
