-- Esquema MySQL para Hostinger (phpMyAdmin)
-- Base de datos para: Soluciones Domésticas y más (solucionesdomesticasymas.com)

CREATE TABLE IF NOT EXISTS `candidates` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `name` VARCHAR(160) NOT NULL,
  `city` VARCHAR(120) NOT NULL DEFAULT 'San Pedro Sula',
  `skills` JSON NOT NULL,
  `mode` VARCHAR(80) NOT NULL DEFAULT 'Dormida adentro',
  `pay` VARCHAR(80) NOT NULL DEFAULT 'L. 8,000 - 9,500',
  `phone` VARCHAR(40) NOT NULL,
  `voice_note_text` TEXT NULL,
  `audio_url` VARCHAR(500) NULL,
  `photo_url` VARCHAR(500) NULL,
  `dni_photo_url` VARCHAR(500) NULL,
  `reference_contact` VARCHAR(180) NULL,
  `has_antecedentes` TINYINT(1) NOT NULL DEFAULT 0,
  `is_verified` TINYINT(1) NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `employers` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `name` VARCHAR(160) NOT NULL,
  `phone` VARCHAR(40) NOT NULL,
  `city` VARCHAR(120) NOT NULL DEFAULT 'San Pedro Sula',
  `colonia` VARCHAR(160) NOT NULL,
  `house_type` VARCHAR(80) NOT NULL,
  `rooms` VARCHAR(60) NOT NULL,
  `people` INT NOT NULL DEFAULT 4,
  `household` JSON NULL,
  `tasks` JSON NOT NULL,
  `mode` VARCHAR(80) NOT NULL,
  `salary` INT NOT NULL DEFAULT 8500,
  `require_verified` TINYINT(1) NOT NULL DEFAULT 1,
  `notes` TEXT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
