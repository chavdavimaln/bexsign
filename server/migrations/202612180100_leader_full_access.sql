-- Leader: full access to everything in BexSign
--
-- A leader runs the organization alongside a manager, so they may change, add and edit anything, give access to
-- anyone (roles and user permissions), and work with every document, template, setting and compliance record -
-- the legal and certification pages included.
--
-- The default grants in server/utils/permissions.js are only seeded for role/permission pairs that were never
-- set (INSERT IGNORE), so that change alone does not move a database that has been running. This migration
-- grants the whole catalog to the leader role, both the pairs already stored as "denied" and any that are
-- missing. Taking a permission away from one leader afterwards is done in Settings > Permissions, as a user
-- override, and that override is left untouched here.

-- Rows that already exist for the leader (allowed = 0 among them) are turned on.
UPDATE `role_permissions` SET `allowed` = 1 WHERE `role_key` = 'leader';

-- Any permission in the catalog the leader has no row for at all is added, already granted.
INSERT INTO `role_permissions` (`role_key`, `permission_key`, `allowed`)
SELECT 'leader', `p`.`permission_key`, 1
FROM `permissions` `p`
WHERE NOT EXISTS (
  SELECT 1 FROM `role_permissions` `rp`
  WHERE `rp`.`role_key` = 'leader' AND `rp`.`permission_key` = `p`.`permission_key`
);
