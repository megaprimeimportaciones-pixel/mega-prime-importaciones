-- Applied in production during the global security audit.
-- Removes schema-administration privileges from PostgREST API roles.
-- Ordinary application DML grants and all existing RLS policies remain unchanged.
REVOKE TRUNCATE, REFERENCES, TRIGGER, MAINTAIN ON ALL TABLES IN SCHEMA public FROM anon, authenticated;

-- Prevent these elevated table privileges from being reintroduced for future
-- public tables created by the postgres role.
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE TRUNCATE, REFERENCES, TRIGGER, MAINTAIN ON TABLES FROM anon, authenticated;
