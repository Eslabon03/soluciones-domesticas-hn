<?php
require_once __DIR__ . '/db.php';

$method = $_SERVER['REQUEST_METHOD'];

if ($method === 'GET') {
    $stmt = $pdo->query('SELECT * FROM employers ORDER BY created_at DESC');
    $rows = $stmt->fetchAll();
    foreach ($rows as &$r) {
        $r['id'] = (string)$r['id'];
        $r['household'] = json_decode($r['household'] ?? '[]', true) ?: [];
        $r['tasks'] = json_decode($r['tasks'] ?? '[]', true) ?: [];
        $r['people'] = (int)$r['people'];
        $r['salary'] = (int)$r['salary'];
        $r['require_verified'] = (bool)$r['require_verified'];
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

    $stmt = $pdo->prepare(
        'INSERT INTO employers (name, phone, city, colonia, house_type, rooms, people, household, tasks, mode, salary, require_verified, notes)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
    );
    $stmt->execute([
        $input['name'] ?? '',
        $input['phone'] ?? '',
        $input['city'] ?? 'San Pedro Sula',
        $input['colonia'] ?? '',
        $input['house_type'] ?? 'Casa 1 planta',
        $input['rooms'] ?? '3-4 habitaciones',
        (int)($input['people'] ?? 4),
        json_encode($input['household'] ?? [], JSON_UNESCAPED_UNICODE),
        json_encode($input['tasks'] ?? [], JSON_UNESCAPED_UNICODE),
        $input['mode'] ?? 'Dormida adentro',
        (int)($input['salary'] ?? 8500),
        !empty($input['require_verified']) ? 1 : 0,
        $input['notes'] ?? null,
    ]);

    $id = $pdo->lastInsertId();
    $row = $pdo->query("SELECT * FROM employers WHERE id = " . (int)$id)->fetch();
    $row['id'] = (string)$row['id'];
    $row['household'] = json_decode($row['household'] ?? '[]', true) ?: [];
    $row['tasks'] = json_decode($row['tasks'] ?? '[]', true) ?: [];
    $row['people'] = (int)$row['people'];
    $row['salary'] = (int)$row['salary'];
    $row['require_verified'] = (bool)$row['require_verified'];

    $tasksTxt = implode(', ', $row['tasks']);
    notifyWhatsApp("🏠 NUEVA SOLICITUD DE FAMILIA:\nNombre: {$row['name']}\nCiudad: {$row['city']} ({$row['colonia']})\nVivienda: {$row['house_type']}, {$row['rooms']}\nModalidad: {$row['mode']}\nPresupuesto: L. {$row['salary']}/mes\nLabores: {$tasksTxt}\nWhatsApp: +504 {$row['phone']}");

    echo json_encode(['configured' => true, 'data' => $row]);
    exit;
}

http_response_code(405);
echo json_encode(['error' => 'Método no permitido']);
