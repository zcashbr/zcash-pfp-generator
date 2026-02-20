ALTER TABLE `avatars` ADD `versionHistory` text;--> statement-breakpoint
ALTER TABLE `avatars` DROP COLUMN `parentAvatarId`;--> statement-breakpoint
ALTER TABLE `avatars` DROP COLUMN `editDescription`;