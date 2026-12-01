INSERT INTO `Permission` (`id`, `key`, `module`, `action`, `description`)
VALUES ('system_status_view', 'status-sistema.view', 'status-sistema', 'view', 'Visualizar status do sistema')
ON DUPLICATE KEY UPDATE `description` = VALUES(`description`);

INSERT IGNORE INTO `RolePermission` (`roleId`, `permissionId`)
SELECT `Role`.`id`, `Permission`.`id` FROM `Role` JOIN `Permission` ON `Permission`.`key` = 'status-sistema.view'
WHERE `Role`.`name` = 'Admin';
