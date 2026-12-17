<?php
require_once __DIR__ . '/db.php';

$method = $_SERVER['REQUEST_METHOD'];

if ($method === 'GET') {
    $stmt = $pdo->query('SELECT * FROM candidates ORDER BY created_at DESC');
    $rows = $stmt->fetchAll();
    foreach ($rows as &$r) {
        $r['id'] = (string)$r['id'];
        $r['skills'] = json_decode($r['skills'] ?? '[]', true) ?: [];
        $r['has_antecedentes'] = (bool)$r['has_antecedentes'];
        $r['is_verified'] = (bool)$r['is_verified'];
    }
    echo json_encode(['configured' => true, 'data' => $rows]);
    exit;
}

if ($method === 'POST') {
    $input = json_decode(file_get_contents('php://input'), true);
    if (!$input) {
        http_response_code(400);
        echo json_encode(['error' => 'JSON inválido']);
        exit;
    }

    // Actualización de verificación (antecedentes / verificada)
    if (($input['action'] ?? '') === 'verify' && !empty($input['id'])) {
        $field = $input['field'] === 'has_antecedentes' ? 'has_antecedentes' : 'is_verified';
        $val = !empty($input['value']) ? 1 : 0;
        $stmt = $pdo->prepare("UPDATE candidates SET {$field} = ? WHERE id = ?");
        $stmt->execute([$val, $input['id']]);
        echo json_encode(['ok' => true]);
        exit;
    }

    $stmt = $pdo->prepare(
        'INSERT INTO candidates (name, city, skills, mode, pay, phone, voice_note_text, audio_url, photo_url, dni_photo_url, reference_contact, has_antecedentes, is_verified)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
    );
    $stmt->execute([
        $input['name'] ?? 'Candidata',
        $input['city'] ?? 'San Pedro Sula',
        json_encode($input['skills'] ?? [], JSON_UNESCAPED_UNICODE),
        $input['mode'] ?? 'Dormida adentro',
        $input['pay'] ?? 'L. 8,000 - 9,500',
        $input['phone'] ?? '',
        $input['voice_note_text'] ?? null,
        $input['audio_url'] ?? null,
        $input['photo_url'] ?? null,
        $input['dni_photo_url'] ?? null,
        $input['reference_contact'] ?? null,
        !empty($input['has_antecedentes']) ? 1 : 0,
        !empty($input['is_verified']) ? 1 : 0,
    ]);

    $id = $pdo->lastInsertId();
    $row = $pdo->query("SELECT * FROM candidates WHERE id = " . (int)$id)->fetch();
    $row['id'] = (string)$row['id'];
    $row['skills'] = json_decode($row['skills'] ?? '[]', true) ?: [];
    $row['has_antecedentes'] = (bool)$row['has_antecedentes'];
    $row['is_verified'] = (bool)$row['is_verified'];

    $skillsTxt = implode(', ', $row['skills']);
    notifyWhatsApp("👩‍🍳 NUEVA CANDIDATA en Soluciones Domésticas y más:\nNombre: {$row['name']}\nCiudad: {$row['city']}\nModalidad: {$row['mode']}\nPago: {$row['pay']}\nLabores: {$skillsTxt}\nCelular: +504 {$row['phone']}\nVer en Panel: https://solucionesdomesticasymas.com");

    echo json_encode(['configured' => true, 'data' => $row]);
    exit;
}

http_response_code(405);
echo json_encode(['error' => 'Método no permitido']);
