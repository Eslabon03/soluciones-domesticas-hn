<?php
header('Content-Type: application/json; charset=utf-8');

$configPath = __DIR__ . '/config.php';
if (!file_exists($configPath)) {
    echo json_encode(['configured' => false, 'error' => 'Falta api/config.php']);
    exit;
}

require_once $configPath;

try {
    $dsn = 'mysql:host=' . DB_HOST . ';dbname=' . DB_NAME . ';charset=utf8mb4';
    $pdo = new PDO($dsn, DB_USER, DB_PASS, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    ]);

    // Crear tablas automáticamente si aún no existen en MySQL
    $pdo->exec("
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
    ");

    $pdo->exec("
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
    ");
} catch (Throwable $e) {
    http_response_code(500);
    echo json_encode(['configured' => false, 'error' => 'Error de conexión MySQL']);
    exit;
}

function notifyWhatsApp(string $message): void {
    if (!defined('CALLMEBOT_APIKEY') || empty(CALLMEBOT_APIKEY)) {
        return;
    }
    $phone = defined('NOTIFY_WHATSAPP') && !empty(NOTIFY_WHATSAPP) ? NOTIFY_WHATSAPP : '50499632082';
    $url = 'https://api.callmebot.com/whatsapp.php?phone=' . urlencode($phone)
         . '&text=' . urlencode($message)
         . '&apikey=' . urlencode(CALLMEBOT_APIKEY);

    $ctx = stream_context_create(['http' => ['timeout' => 3]]);
    @file_get_contents($url, false, $ctx);
}

