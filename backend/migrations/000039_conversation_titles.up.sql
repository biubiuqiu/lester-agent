-- Existing titles are user data. Only new conversations without an explicit
-- name opt into automatic naming, and a manual rename always opts out.
ALTER TABLE conversations ADD COLUMN auto_title boolean NOT NULL DEFAULT false;
ALTER TABLE model_request_usage DROP CONSTRAINT model_request_usage_purpose_check;
ALTER TABLE model_request_usage ADD CONSTRAINT model_request_usage_purpose_check
    CHECK (purpose IN ('execution','compaction','permission_review','title'));
