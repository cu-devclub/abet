-- Only staff hold curricula now (a curriculum on a user is a download permission).
DELETE FROM user_curricula uc USING users u WHERE u.id = uc.user_id AND u.role <> 'staff';
