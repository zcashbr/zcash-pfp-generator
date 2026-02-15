CREATE TABLE `avatars` (
	`id` int AUTO_INCREMENT NOT NULL,
	`sessionId` varchar(128) NOT NULL,
	`userId` int,
	`username` varchar(128),
	`style` varchar(32) NOT NULL,
	`hair` varchar(32) NOT NULL,
	`beard` varchar(32) NOT NULL,
	`skinTone` varchar(32) NOT NULL,
	`glasses` int NOT NULL DEFAULT 0,
	`logo` varchar(64) NOT NULL,
	`customPrompt` text,
	`referenceUrl` text,
	`imageUrl` text NOT NULL,
	`avatarHash` varchar(128) NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `avatars_id` PRIMARY KEY(`id`),
	CONSTRAINT `avatars_avatarHash_unique` UNIQUE(`avatarHash`)
);
