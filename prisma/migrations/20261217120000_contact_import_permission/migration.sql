INSERT INTO `Permission` (`id`, `key`, `module`, `action`, `description`)
VALUES ('contacts_import_permission', 'contatos.import', 'contatos', 'import', 'Importar contatos')
ON DUPLICATE KEY UPDATE `module` = VALUES(`module`), `action` = VALUES(`action`);

INSERT IGNORE INTO `RolePermission` (`roleId`, `permissionId`)
SELECT existing.`roleId`, imported.`id`
FROM `RolePermission` existing
JOIN `Permission` original ON original.`id` = existing.`permissionId` AND original.`key` = 'contatos.create'
JOIN `Permission` imported ON imported.`key` = 'contatos.import';
