-- Migration 067: Add is_archived flag to part table for soft-archiving via MCP archive_part

ALTER TABLE `part` ADD COLUMN `is_archived` TINYINT(1) NOT NULL DEFAULT 0;
ALTER TABLE `part` ADD KEY `idx_part_archived` (`is_archived`);
