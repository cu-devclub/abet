-- Restores the 000001 shape (nullable department_id, curriculum_id, one-of CHECK, department unique index).
-- The data is NOT rebuilt: the curricula rows created by the up migration stay as plain curriculum scopes
-- (still a valid scope, equal to the old department scope at migration time); whether a set of curricula
-- came from a whole department cannot be known afterwards.
ALTER TABLE admin_scopes ALTER COLUMN curriculum_id DROP NOT NULL;
ALTER TABLE admin_scopes ADD COLUMN department_id UUID REFERENCES departments(id) ON DELETE CASCADE;
ALTER TABLE admin_scopes ADD CHECK ((department_id IS NULL) <> (curriculum_id IS NULL));
CREATE UNIQUE INDEX uq_admin_scope_dept ON admin_scopes(user_id, department_id) WHERE department_id IS NOT NULL;
