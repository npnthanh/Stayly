-- One-time setup of the Stayly database and its two roles. Run as a superuser:
--
--   psql -U postgres -h localhost \
--     -v owner_password='...' -v app_password='...' \
--     -f db/init.sql
--
-- stayly_owner  owns every table; used for migrations, seed and system jobs.
--               As table owner it is not subject to RLS.
-- stayly_app    used by the web app. Not owner, NOBYPASSRLS, so RLS always applies.

CREATE ROLE stayly_owner LOGIN PASSWORD :'owner_password';
CREATE ROLE stayly_app LOGIN PASSWORD :'app_password' NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE;

CREATE DATABASE stayly OWNER stayly_owner ENCODING 'UTF8' TEMPLATE template0;

\connect stayly

REVOKE ALL ON SCHEMA public FROM PUBLIC;
GRANT ALL ON SCHEMA public TO stayly_owner;
GRANT USAGE ON SCHEMA public TO stayly_app;

-- Tables created later by stayly_owner (via migrations) are usable by the app role.
-- What it can actually see is decided by the RLS policies.
ALTER DEFAULT PRIVILEGES FOR ROLE stayly_owner IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO stayly_app;
ALTER DEFAULT PRIVILEGES FOR ROLE stayly_owner IN SCHEMA public
  GRANT USAGE, SELECT ON SEQUENCES TO stayly_app;
