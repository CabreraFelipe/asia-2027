CREATE UNIQUE INDEX `photos_user_photo` ON `photos` (`user_id`,`id`);
--> statement-breakpoint
CREATE TABLE `import_photo_attempts` (
  `user_id` text NOT NULL,
  `file_sha256` text NOT NULL,
  `total` integer NOT NULL,
  PRIMARY KEY (`user_id`,`file_sha256`),
  FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade,
  CONSTRAINT `import_photo_file_hash` CHECK (length(`file_sha256`) = 64 AND `file_sha256` NOT GLOB '*[^0-9a-f]*'),
  CONSTRAINT `import_photo_total` CHECK (typeof(`total`) = 'integer' AND `total` BETWEEN 1 AND 4294967295)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `import_photo_attempts_total` ON `import_photo_attempts` (`user_id`,`file_sha256`,`total`);
--> statement-breakpoint
CREATE TABLE `import_photo_progress` (
  `user_id` text NOT NULL,
  `file_sha256` text NOT NULL,
  `total` integer NOT NULL,
  `position` integer NOT NULL,
  `identity_sha256` text NOT NULL,
  `photo_id` text,
  PRIMARY KEY (`user_id`,`file_sha256`,`position`),
  FOREIGN KEY (`user_id`,`file_sha256`,`total`) REFERENCES `import_photo_attempts`(`user_id`,`file_sha256`,`total`) ON DELETE cascade,
  FOREIGN KEY (`user_id`,`photo_id`) REFERENCES `photos`(`user_id`,`id`) ON DELETE cascade,
  CONSTRAINT `import_photo_position` CHECK (typeof(`position`) = 'integer' AND `position` >= 0 AND `position` < `total`),
  CONSTRAINT `import_photo_identity` CHECK (length(`identity_sha256`) = 64 AND `identity_sha256` NOT GLOB '*[^0-9a-f]*')
);
--> statement-breakpoint
CREATE INDEX `import_photo_progress_photo` ON `import_photo_progress` (`user_id`,`photo_id`);
