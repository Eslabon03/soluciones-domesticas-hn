<?php
header('Content-Type: application/json; charset=utf-8');

if ($_SERVER['REQUEST_METHOD'] !== 'POST' || empty($_FILES['file'])) {
    http_response_code(400);
    echo json_encode(['error' => 'Archivo requerido']);
    exit;
}

$allowedFolders = ['fotos', 'dni', 'audios'];
$folder = $_POST['folder'] ?? 'fotos';
if (!in_array($folder, $allowedFolders, true)) {
    $folder = 'fotos';
}

$file = $_FILES['file'];
if ($file['error'] !== UPLOAD_ERR_OK) {
    http_response_code(400);
    echo json_encode(['error' => 'Error al subir archivo']);
    exit;
}

$ext = strtolower(pathinfo($file['name'], PATHINFO_EXTENSION));
$allowedExt = ['jpg', 'jpeg', 'png', 'webp', 'webm', 'ogg', 'mp3', 'm4a', 'wav'];
if (!in_array($ext, $allowedExt, true)) {
    $ext = $folder === 'audios' ? 'webm' : 'jpg';
}

$baseUploadDir = dirname(__DIR__) . '/uploads';
$targetDir = $baseUploadDir . '/' . $folder;
if (!is_dir($targetDir)) {
    mkdir($targetDir, 0755, true);
}

// Proteger carpeta uploads contra ejecución de scripts PHP
$htaccess = $baseUploadDir . '/.htaccess';
if (!file_exists($htaccess)) {
    file_put_contents($htaccess, "Options -ExecCGI\nphp_flag engine off\n");
}

$filename = date('Ymd_His') . '_' . bin2hex(random_bytes(4)) . '.' . $ext;
$dest = $targetDir . '/' . $filename;

if (!move_uploaded_file($file['tmp_name'], $dest)) {
    http_response_code(500);
    echo json_encode(['error' => 'No se pudo guardar el archivo']);
    exit;
}

echo json_encode(['url' => '/uploads/' . $folder . '/' . $filename]);
