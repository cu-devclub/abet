-- Admin scope is stored as curricula only (the UI picks a department, then its curricula).
-- 1) Replace every department scope by the department's CURRENT curricula (later curricula are not auto-included).
INSERT INTO admin_scopes (user_id, curriculum_id)
SELECT s.user_id, c.id
FROM admin_scopes s
JOIN curricula c ON c.department_id = s.department_id
WHERE s.department_id IS NOT NULL
ON CONFLICT DO NOTHING;

-- 2) Drop the department rows, the department column (also drops the one-of CHECK and its index) and require a curriculum.
DELETE FROM admin_scopes WHERE department_id IS NOT NULL;
DROP INDEX IF EXISTS uq_admin_scope_dept;
ALTER TABLE admin_scopes DROP COLUMN department_id;
ALTER TABLE admin_scopes ALTER COLUMN curriculum_id SET NOT NULL;
