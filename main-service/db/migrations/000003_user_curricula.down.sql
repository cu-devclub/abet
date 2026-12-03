ALTER TABLE users ADD COLUMN curriculum_id UUID REFERENCES curricula(id) ON DELETE RESTRICT;

-- A user can only keep one curriculum again: restore the first one (by code).
UPDATE users u SET curriculum_id = (
  SELECT c.id FROM user_curricula uc JOIN curricula c ON c.id = uc.curriculum_id
  WHERE uc.user_id = u.id ORDER BY c.code, c.id LIMIT 1
);

DROP TABLE user_curricula;
