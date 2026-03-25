ALTER TABLE `digital_employee_memories`
  ADD COLUMN `status` varchar(20) NOT NULL DEFAULT 'active';

ALTER TABLE `digital_employee_memories`
  ADD COLUMN `invalidated_at` timestamp NULL;

ALTER TABLE `digital_employee_memories`
  ADD COLUMN `invalidated_by` varchar(36) NULL;

ALTER TABLE `digital_employee_memories`
  ADD CONSTRAINT `digital_employee_memories_invalidated_by_user_id_fk`
  FOREIGN KEY (`invalidated_by`) REFERENCES `user`(`id`)
  ON DELETE SET NULL ON UPDATE NO ACTION;
