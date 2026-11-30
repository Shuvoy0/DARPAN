# Database
users · sessions · email_tokens · cases · observations · analyses · progression_records · reports.
UUID string keys, UTC timestamps, `ON DELETE CASCADE` from user → case → observation → analysis. Image bytes are never stored in the database (only `image_storage_key`). `analyses.result_json` holds the validated structured result.
