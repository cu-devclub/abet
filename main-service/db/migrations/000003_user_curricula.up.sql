CREATE TABLE user_curricula (
  user_id       UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  curriculum_id UUID NOT NULL REFERENCES curricula(id) ON DELETE CASCADE,
  PRIMARY KEY (user_id, curriculum_id)
);
CREATE INDEX idx_user_curricula_curriculum ON user_curricula(curriculum_id);

INSERT INTO user_curricula (user_id, curriculum_id)
SELECT id, curriculum_id FROM users WHERE curriculum_id IS NOT NULL;

ALTER TABLE users DROP COLUMN curriculum_id;
