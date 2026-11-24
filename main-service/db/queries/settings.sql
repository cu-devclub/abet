-- name: ListSettings :many
SELECT key, value FROM system_settings WHERE key = ANY($1::text[]);

-- name: UpsertSetting :exec
INSERT INTO system_settings (key, value, updated_at, updated_by)
VALUES ($1, $2, $3, $4)
ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = EXCLUDED.updated_at, updated_by = EXCLUDED.updated_by;
