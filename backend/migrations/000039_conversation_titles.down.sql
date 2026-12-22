-- Preserve all names and previously recorded usage. NOT VALID only exempts
-- historical rows, so new writes must still conform to the old purpose set.
ALTER TABLE conversations DROP COLUMN auto_title;
ALTER TABLE model_request_usage DROP CONSTRAINT model_request_usage_purpose_check;
ALTER TABLE model_request_usage ADD CONSTRAINT model_request_usage_purpose_check
    CHECK (purpose IN ('execution','compaction','permission_review')) NOT VALID;
