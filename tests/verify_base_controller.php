<?php

declare(strict_types=1);

require __DIR__ . '/../vendor/autoload.php';

use App\Config;
use App\Controllers\BuyListController;
use App\Controllers\EquipmentController;
use App\Controllers\IntakeController;
use App\Controllers\NoticeController;
use App\Controllers\WatchController;
use App\Db;
use Slim\Factory\AppFactory;
use Slim\Psr7\Factory\ServerRequestFactory;

$passes = [];
$failures = [];

function assertTest(bool $condition, string $description, array &$passes, array &$failures): void
{
    if ($condition) {
        $passes[] = $description;
        echo "[PASS] {$description}\n";
    } else {
        $failures[] = $description;
        echo "[FAIL] {$description}\n";
    }
}

echo "=== Running BaseController + BuyListController Verification ===\n\n";

putenv('DB_CONNECTION=sqlite');
putenv('DB_DATABASE=:memory:');
Config::load();

$pdo = Db::get();
$pdo->exec(
    "CREATE TABLE IF NOT EXISTS buy_list_item (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        part_name TEXT NOT NULL,
        quantity INTEGER NOT NULL DEFAULT 1,
        part_number TEXT DEFAULT NULL,
        supplier TEXT DEFAULT NULL,
        notes TEXT DEFAULT NULL,
        ticket_id INTEGER DEFAULT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )"
);
try {
    $pdo->exec('ALTER TABLE building ADD COLUMN aliases TEXT DEFAULT NULL');
} catch (\Throwable) {
    // Column already exists
}
$pdo->exec("INSERT INTO stockpile (name, location) VALUES ('Main Shop', 'Shop')");
$seededStockpileId = (int) $pdo->lastInsertId();

$app = AppFactory::create();
$app->addBodyParsingMiddleware();
$app->get('/api/buy-list/manual', [BuyListController::class, 'listManual']);
$app->post('/api/buy-list/manual', [BuyListController::class, 'createManual']);
$app->delete('/api/buy-list/manual/{id}', [BuyListController::class, 'deleteManual']);
$app->post('/api/intake', [IntakeController::class, 'intake']);
$app->get('/api/watches', [WatchController::class, 'index']);
$app->get('/api/watches/{id}', [WatchController::class, 'show']);
$app->post('/api/watches', [WatchController::class, 'create']);
$app->patch('/api/watches/{id}', [WatchController::class, 'update']);
$app->get('/api/stockpiles/{id}/equipment', [EquipmentController::class, 'listByStockpile']);
$app->post('/api/stockpiles/{id}/equipment', [EquipmentController::class, 'createForStockpile']);
$app->patch('/api/equipment/{id}', [EquipmentController::class, 'update']);
$app->delete('/api/equipment/{id}', [EquipmentController::class, 'delete']);
$app->get('/api/notices', [NoticeController::class, 'index']);
$app->post('/api/notices', [NoticeController::class, 'create']);
$app->get('/api/notices/{id}', [NoticeController::class, 'show']);
$app->patch('/api/notices/{id}', [NoticeController::class, 'update']);
$app->get('/api/notices/{id}/gate-status', [NoticeController::class, 'gateStatus']);

function dispatchRequest($app, string $method, string $path, ?array $body = null): array
{
    $factory = new ServerRequestFactory();
    $req = $factory->createServerRequest($method, $path);
    if ($body !== null) {
        $req = $req->withHeader('Content-Type', 'application/json');
        $req->getBody()->write(json_encode($body));
    }

    $res = $app->handle($req);
    $raw = (string) $res->getBody();

    return [
        'status' => $res->getStatusCode(),
        'body' => json_decode($raw, true),
        'raw' => $raw,
    ];
}

// 1. GET list returns 200 with envelope {data: [...], error: null}
$resList = dispatchRequest($app, 'GET', '/api/buy-list/manual');
assertTest(
    $resList['status'] === 200
    && is_array($resList['body'])
    && array_key_exists('data', $resList['body'])
    && is_array($resList['body']['data'])
    && array_key_exists('error', $resList['body'])
    && $resList['body']['error'] === null,
    "1. GET /api/buy-list/manual returns 200 with envelope {data: [...], error: null}",
    $passes,
    $failures
);

// 2. POST create with a valid body returns 201 and the created item in data
$resCreate = dispatchRequest($app, 'POST', '/api/buy-list/manual', [
    'part_name' => 'Capacitor 45/5 uF',
    'quantity' => 2,
    'part_number' => 'CAP-45-5',
    'supplier' => 'Johnstone',
    'notes' => 'Truck stock',
]);
$createdId = (int) ($resCreate['body']['data']['id'] ?? 0);
assertTest(
    $resCreate['status'] === 201
    && $createdId > 0
    && ($resCreate['body']['data']['part_name'] ?? null) === 'Capacitor 45/5 uF'
    && (int) ($resCreate['body']['data']['quantity'] ?? 0) === 2
    && array_key_exists('error', $resCreate['body'])
    && $resCreate['body']['error'] === null,
    "2. POST /api/buy-list/manual with a valid body returns 201 and the created item in data",
    $passes,
    $failures
);

// 3. POST create with an invalid body returns 400 with error.code = 'validation_error'
$resInvalid = dispatchRequest($app, 'POST', '/api/buy-list/manual', [
    'part_name' => '',
    'quantity' => 0,
]);
assertTest(
    $resInvalid['status'] === 400
    && array_key_exists('data', $resInvalid['body'])
    && $resInvalid['body']['data'] === null
    && ($resInvalid['body']['error']['code'] ?? null) === 'validation_error',
    "3. POST /api/buy-list/manual with an invalid body returns 400 with error.code = 'validation_error'",
    $passes,
    $failures
);

// 4. DELETE with id 0 returns 404 with error.code = 'not_found'
$resZero = dispatchRequest($app, 'DELETE', '/api/buy-list/manual/0');
assertTest(
    $resZero['status'] === 404
    && array_key_exists('data', $resZero['body'])
    && $resZero['body']['data'] === null
    && ($resZero['body']['error']['code'] ?? null) === 'not_found',
    "4. DELETE /api/buy-list/manual/0 returns 404 with error.code = 'not_found'",
    $passes,
    $failures
);

// 5. DELETE an existing item returns 200 with data.deleted = true and the same id
$resDelete = dispatchRequest($app, 'DELETE', "/api/buy-list/manual/{$createdId}");
assertTest(
    $resDelete['status'] === 200
    && ($resDelete['body']['data']['deleted'] ?? null) === true
    && (int) ($resDelete['body']['data']['id'] ?? 0) === $createdId
    && array_key_exists('error', $resDelete['body'])
    && $resDelete['body']['error'] === null,
    "5. DELETE /api/buy-list/manual/{id} on existing item returns 200 with data.deleted = true and same id",
    $passes,
    $failures
);

// 6. POST /api/intake with a valid body (verbatim_text set, no photo) returns 201 and created ticket in data
$resIntakeValid = dispatchRequest($app, 'POST', '/api/intake', [
    'verbatim_text' => 'Unit 101 no heat reported by tenant',
]);
assertTest(
    $resIntakeValid['status'] === 201
    && isset($resIntakeValid['body']['data']['id'])
    && (int) $resIntakeValid['body']['data']['id'] > 0
    && is_string($resIntakeValid['body']['data']['title'] ?? null)
    && trim((string) $resIntakeValid['body']['data']['title']) !== ''
    && array_key_exists('error', $resIntakeValid['body'])
    && $resIntakeValid['body']['error'] === null,
    "6. POST /api/intake with a valid body (verbatim_text set, no photo) returns 201 and created ticket in data",
    $passes,
    $failures
);

// 7. POST /api/intake with an empty body returns 400 with error.code = 'validation_error'
$resIntakeEmpty = dispatchRequest($app, 'POST', '/api/intake', []);
assertTest(
    $resIntakeEmpty['status'] === 400
    && array_key_exists('data', $resIntakeEmpty['body'])
    && $resIntakeEmpty['body']['data'] === null
    && ($resIntakeEmpty['body']['error']['code'] ?? null) === 'validation_error',
    "7. POST /api/intake with an empty body returns 400 with error.code = 'validation_error'",
    $passes,
    $failures
);

// 8. GET /api/watches returns 200 with envelope {data: [...], error: null}
$resWatches = dispatchRequest($app, 'GET', '/api/watches');
assertTest(
    $resWatches['status'] === 200
    && is_array($resWatches['body'])
    && array_key_exists('data', $resWatches['body'])
    && is_array($resWatches['body']['data'])
    && array_key_exists('error', $resWatches['body'])
    && $resWatches['body']['error'] === null,
    "8. GET /api/watches returns 200 with envelope {data: [...], error: null}",
    $passes,
    $failures
);

// 9. POST /api/watches with a valid body (watch_type set) returns 201 and the created watch in data
$resWatchCreate = dispatchRequest($app, 'POST', '/api/watches', [
    'watch_type' => 'reply_waiting',
    'title' => 'Waiting for PM approval on 229-104',
]);
$createdWatchId = (int) ($resWatchCreate['body']['data']['id'] ?? 0);
assertTest(
    $resWatchCreate['status'] === 201
    && $createdWatchId > 0
    && ($resWatchCreate['body']['data']['watch_type'] ?? null) === 'reply_waiting'
    && array_key_exists('error', $resWatchCreate['body'])
    && $resWatchCreate['body']['error'] === null,
    "9. POST /api/watches with a valid body (watch_type set) returns 201 and the created watch in data",
    $passes,
    $failures
);

// 10. PATCH /api/watches/{id} with action = acknowledge on the watch created in case 9 returns 200 and updated watch in data
$resWatchAck = dispatchRequest($app, 'PATCH', "/api/watches/{$createdWatchId}", [
    'action' => 'acknowledge',
]);
assertTest(
    $resWatchAck['status'] === 200
    && (int) ($resWatchAck['body']['data']['id'] ?? 0) === $createdWatchId
    && ($resWatchAck['body']['data']['state'] ?? null) === 'acknowledged'
    && array_key_exists('error', $resWatchAck['body'])
    && $resWatchAck['body']['error'] === null,
    "10. PATCH /api/watches/{id} with action = acknowledge returns 200 and updated watch in data",
    $passes,
    $failures
);

// 11. GET /api/watches/999999 returns 404 with error.code = 'not_found'
$resWatchMissing = dispatchRequest($app, 'GET', '/api/watches/999999');
assertTest(
    $resWatchMissing['status'] === 404
    && array_key_exists('data', $resWatchMissing['body'])
    && $resWatchMissing['body']['data'] === null
    && ($resWatchMissing['body']['error']['code'] ?? null) === 'not_found',
    "11. GET /api/watches/999999 returns 404 with error.code = 'not_found'",
    $passes,
    $failures
);

// 12. GET /api/stockpiles/{seededId}/equipment returns 200 with envelope {data: [...], error: null}
$resEquipList = dispatchRequest($app, 'GET', "/api/stockpiles/{$seededStockpileId}/equipment");
assertTest(
    $resEquipList['status'] === 200
    && is_array($resEquipList['body'])
    && array_key_exists('data', $resEquipList['body'])
    && is_array($resEquipList['body']['data'])
    && array_key_exists('error', $resEquipList['body'])
    && $resEquipList['body']['error'] === null,
    "12. GET /api/stockpiles/{seededId}/equipment returns 200 with envelope {data: [...], error: null}",
    $passes,
    $failures
);

// 13. POST /api/stockpiles/{seededId}/equipment with a valid body returns 201 and the created item in data
$resEquipCreate = dispatchRequest($app, 'POST', "/api/stockpiles/{$seededStockpileId}/equipment", [
    'name' => 'Recovery Machine',
    'status' => 'available',
    'category' => 'HVAC',
]);
$createdEquipId = (int) ($resEquipCreate['body']['data']['id'] ?? 0);
assertTest(
    $resEquipCreate['status'] === 201
    && $createdEquipId > 0
    && ($resEquipCreate['body']['data']['name'] ?? null) === 'Recovery Machine'
    && (int) ($resEquipCreate['body']['data']['stockpile_id'] ?? 0) === $seededStockpileId
    && array_key_exists('error', $resEquipCreate['body'])
    && $resEquipCreate['body']['error'] === null,
    "13. POST /api/stockpiles/{seededId}/equipment with a valid body returns 201 and created item in data",
    $passes,
    $failures
);

// 14. POST /api/stockpiles/999999/equipment returns 400 with error.code = 'validation_error' (deliberate 400 loud fail)
$resEquipUnknownSp = dispatchRequest($app, 'POST', '/api/stockpiles/999999/equipment', [
    'name' => 'Orphan Tool',
]);
assertTest(
    $resEquipUnknownSp['status'] === 400
    && array_key_exists('data', $resEquipUnknownSp['body'])
    && $resEquipUnknownSp['body']['data'] === null
    && ($resEquipUnknownSp['body']['error']['code'] ?? null) === 'validation_error',
    "14. POST /api/stockpiles/999999/equipment returns 400 with error.code = 'validation_error'",
    $passes,
    $failures
);

// 15. PATCH /api/equipment/999999 with a valid body returns 404 with error.code = 'not_found'
$resEquipUpdateMissing = dispatchRequest($app, 'PATCH', '/api/equipment/999999', [
    'status' => 'needs_service',
]);
assertTest(
    $resEquipUpdateMissing['status'] === 404
    && array_key_exists('data', $resEquipUpdateMissing['body'])
    && $resEquipUpdateMissing['body']['data'] === null
    && ($resEquipUpdateMissing['body']['error']['code'] ?? null) === 'not_found',
    "15. PATCH /api/equipment/999999 with a valid body returns 404 with error.code = 'not_found'",
    $passes,
    $failures
);

// 16. DELETE /api/equipment/999999 returns 404 with error.code = 'not_found'
$resEquipDeleteMissing = dispatchRequest($app, 'DELETE', '/api/equipment/999999');
assertTest(
    $resEquipDeleteMissing['status'] === 404
    && array_key_exists('data', $resEquipDeleteMissing['body'])
    && $resEquipDeleteMissing['body']['data'] === null
    && ($resEquipDeleteMissing['body']['error']['code'] ?? null) === 'not_found',
    "16. DELETE /api/equipment/999999 returns 404 with error.code = 'not_found'",
    $passes,
    $failures
);

// 17. GET /api/notices returns 200 with envelope {data: [...], error: null}
$resNoticeList = dispatchRequest($app, 'GET', '/api/notices');
assertTest(
    $resNoticeList['status'] === 200
    && is_array($resNoticeList['body'])
    && array_key_exists('data', $resNoticeList['body'])
    && is_array($resNoticeList['body']['data'])
    && array_key_exists('error', $resNoticeList['body'])
    && $resNoticeList['body']['error'] === null,
    "17. GET /api/notices returns 200 with envelope {data: [...], error: null}",
    $passes,
    $failures
);

// 18. POST /api/notices with a valid body (entry_start set) returns 201 and the created notice in data
$resNoticeCreate = dispatchRequest($app, 'POST', '/api/notices', [
    'building_id' => 1,
    'title' => 'Entry Notice 229-104',
    'entry_start' => '2026-12-10 09:00:00',
]);
$createdNoticeId = (int) ($resNoticeCreate['body']['data']['id'] ?? 0);
assertTest(
    $resNoticeCreate['status'] === 201
    && $createdNoticeId > 0
    && ($resNoticeCreate['body']['data']['title'] ?? null) === 'Entry Notice 229-104'
    && !empty($resNoticeCreate['body']['data']['serve_by_deadline'])
    && array_key_exists('error', $resNoticeCreate['body'])
    && $resNoticeCreate['body']['error'] === null,
    "18. POST /api/notices with a valid body (entry_start set) returns 201 and created notice in data",
    $passes,
    $failures
);

// 19. POST /api/notices with an empty body returns 400 with error.code = 'validation_error' (pins entry_start gate)
$resNoticeInvalid = dispatchRequest($app, 'POST', '/api/notices', []);
assertTest(
    $resNoticeInvalid['status'] === 400
    && array_key_exists('data', $resNoticeInvalid['body'])
    && $resNoticeInvalid['body']['data'] === null
    && ($resNoticeInvalid['body']['error']['code'] ?? null) === 'validation_error',
    "19. POST /api/notices with an empty body returns 400 with error.code = 'validation_error'",
    $passes,
    $failures
);

// 20. GET /api/notices/999999 returns 404 with error.code = 'not_found'
$resNoticeMissing = dispatchRequest($app, 'GET', '/api/notices/999999');
assertTest(
    $resNoticeMissing['status'] === 404
    && array_key_exists('data', $resNoticeMissing['body'])
    && $resNoticeMissing['body']['data'] === null
    && ($resNoticeMissing['body']['error']['code'] ?? null) === 'not_found',
    "20. GET /api/notices/999999 returns 404 with error.code = 'not_found'",
    $passes,
    $failures
);

// 21. GET /api/notices/{id}/gate-status on the notice created in case 18 returns 200 and data carries gate_status
$resNoticeGate = dispatchRequest($app, 'GET', "/api/notices/{$createdNoticeId}/gate-status");
assertTest(
    $resNoticeGate['status'] === 200
    && (int) ($resNoticeGate['body']['data']['notice_id'] ?? 0) === $createdNoticeId
    && in_array($resNoticeGate['body']['data']['gate_status'] ?? '', ['green', 'amber', 'red'], true)
    && array_key_exists('is_cleared', $resNoticeGate['body']['data'])
    && array_key_exists('error', $resNoticeGate['body'])
    && $resNoticeGate['body']['error'] === null,
    "21. GET /api/notices/{id}/gate-status returns 200 and data carries gate_status",
    $passes,
    $failures
);

echo "\n========================================\n";
echo "BaseController Verification Summary:\n";
echo "Passes: " . count($passes) . "\n";
echo "Failures: " . count($failures) . "\n";
echo "========================================\n";

if (!empty($failures)) {
    echo "FAILED: Some tests failed.\n";
    exit(1);
}

echo "SUCCESS: All BaseController Verification Tests PASSED!\n";
exit(0);
