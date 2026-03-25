ALTER TABLE `messages` ADD COLUMN `model` varchar(255);
ALTER TABLE `messages` ADD COLUMN `cache_read_tokens` int;
ALTER TABLE `messages` ADD COLUMN `cache_write_tokens` int;
ALTER TABLE `messages` ADD COLUMN `reasoning_tokens` int;
