<?php

declare(strict_types=1);

require __DIR__ . '/../vendor/autoload.php';

use App\Config;
use App\Controllers\BuyListController;
use App\Controllers\EquipmentController;
use App\Controllers\IntakeController;
use App\Controllers\JobController;
use App\Controllers\NoticeController;
use App\Controllers\PartController;
use App\Controllers\PhotoController;
use App\Controllers\RunSheetController;
use App\Controllers\TicketController;
use App\Controllers\WatchController;
use App\Controllers\WeatherController;
use App\Db;
use Slim\Factory\AppFactory;
use Slim\Psr7\Factory\ServerRequestFactory;
use Slim\Psr7\UploadedFile;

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
$app->get('/api/run-sheets', [RunSheetController::class, 'index']);
$app->post('/api/run-sheets', [RunSheetController::class, 'create']);
$app->get('/api/run-sheets/{id}', [RunSheetController::class, 'show']);
$app->post('/api/run-sheets/{id}/blocks', [RunSheetController::class, 'addBlock']);
$app->patch('/api/run-sheets/{id}/blocks/{blockId}', [RunSheetController::class, 'updateBlock']);
$app->delete('/api/run-sheets/{id}/blocks/{blockId}', [RunSheetController::class, 'deleteBlock']);
$app->delete('/api/run-sheets/{id}', [RunSheetController::class, 'deleteShell']);
$app->get('/api/tickets', [TicketController::class, 'index']);
$app->post('/api/tickets', [TicketController::class, 'create']);
$app->get('/api/tickets/{id}', [TicketController::class, 'show']);
$app->patch('/api/tickets/{id}', [TicketController::class, 'update']);
$app->post('/api/tickets/{id}/children', [TicketController::class, 'createChild']);
$app->post('/api/tickets/{id}/related', [TicketController::class, 'linkRelated']);
$app->delete('/api/tickets/{id}/related/{relatedId}', [TicketController::class, 'unlinkRelated']);
$app->get('/api/tickets/{id}/corrections', [TicketController::class, 'corrections']);
$app->get('/api/jobs', [JobController::class, 'index']);
$app->post('/api/jobs', [JobController::class, 'create']);
$app->get('/api/jobs/{id}', [JobController::class, 'show']);
$app->patch('/api/jobs/{id}', [JobController::class, 'update']);
$app->post('/api/jobs/{id}/parts-used', [JobController::class, 'addPartsUsed']);
$app->post('/api/jobs/{id}/notes', [JobController::class, 'addNotes']);
$app->post('/api/jobs/sync', [JobController::class, 'batchSync']);
$app->get('/api/parts', [PartController::class, 'index']);
$app->post('/api/parts', [PartController::class, 'create']);
$app->get('/api/parts/{id}', [PartController::class, 'show']);
$app->post('/api/parts/{id}/use', [PartController::class, 'usePart']);
$app->post('/api/stockpiles', [PartController::class, 'createStockpile']);
$app->post('/api/shopping-lists/from-tickets', [PartController::class, 'shoppingList']);
$app->get('/api/weather/rain-check', [WeatherController::class, 'rainCheck']);
$app->post('/api/photos', [PhotoController::class, 'upload']);

function dispatchRequest($app, string $method, string $path, ?array $body = null, array $uploadedFiles = []): array
{
    $factory = new ServerRequestFactory();
    $req = $factory->createServerRequest($method, $path);
    if ($body !== null) {
        $req = $req->withHeader('Content-Type', 'application/json');
        $req->getBody()->write(json_encode($body));
    }
    if (!empty($uploadedFiles)) {
        $req = $req->withUploadedFiles($uploadedFiles);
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

// 22. GET /api/run-sheets returns 200 with envelope {data: [...], error: null}
$resSheetList = dispatchRequest($app, 'GET', '/api/run-sheets');
assertTest(
    $resSheetList['status'] === 200
    && is_array($resSheetList['body'])
    && array_key_exists('data', $resSheetList['body'])
    && is_array($resSheetList['body']['data'])
    && array_key_exists('error', $resSheetList['body'])
    && $resSheetList['body']['error'] === null,
    "22. GET /api/run-sheets returns 200 with envelope {data: [...], error: null}",
    $passes,
    $failures
);

// 23. POST /api/run-sheets with a valid body returns 201 and the created sheet in data
$resSheetCreate = dispatchRequest($app, 'POST', '/api/run-sheets', [
    'run_date' => '2026-12-10',
    'tech_id' => 3,
    'title' => 'Test Day Plan',
]);
$createdSheetId = (int) ($resSheetCreate['body']['data']['id'] ?? 0);
assertTest(
    $resSheetCreate['status'] === 201
    && $createdSheetId > 0
    && ($resSheetCreate['body']['data']['run_date'] ?? null) === '2026-12-10'
    && array_key_exists('error', $resSheetCreate['body'])
    && $resSheetCreate['body']['error'] === null,
    "23. POST /api/run-sheets with a valid body returns 201 and created sheet in data",
    $passes,
    $failures
);

// 24. POST /api/run-sheets/{id}/blocks on case-23 sheet, with a valid body and NO ticket_id, returns 201 and created block in data
$resBlockCreate = dispatchRequest($app, 'POST', "/api/run-sheets/{$createdSheetId}/blocks", [
    'title' => 'Inspect unit 101',
    'estimated_minutes' => 45,
]);
$createdBlockId = (int) ($resBlockCreate['body']['data']['id'] ?? 0);
assertTest(
    $resBlockCreate['status'] === 201
    && $createdBlockId > 0
    && (int) ($resBlockCreate['body']['data']['run_sheet_id'] ?? 0) === $createdSheetId
    && ($resBlockCreate['body']['data']['title'] ?? null) === 'Inspect unit 101'
    && array_key_exists('error', $resBlockCreate['body'])
    && $resBlockCreate['body']['error'] === null,
    "24. POST /api/run-sheets/{id}/blocks with valid body and NO ticket_id returns 201 and created block in data",
    $passes,
    $failures
);

// 25. GET /api/run-sheets/999999 returns 404 with error.code = 'not_found'
$resSheetMissing = dispatchRequest($app, 'GET', '/api/run-sheets/999999');
assertTest(
    $resSheetMissing['status'] === 404
    && array_key_exists('data', $resSheetMissing['body'])
    && $resSheetMissing['body']['data'] === null
    && ($resSheetMissing['body']['error']['code'] ?? null) === 'not_found',
    "25. GET /api/run-sheets/999999 returns 404 with error.code = 'not_found'",
    $passes,
    $failures
);

// 26. DELETE /api/run-sheets/{id}/blocks/999999 returns 404 with error.code = 'not_found'
$resBlockMissing = dispatchRequest($app, 'DELETE', "/api/run-sheets/{$createdSheetId}/blocks/999999");
assertTest(
    $resBlockMissing['status'] === 404
    && array_key_exists('data', $resBlockMissing['body'])
    && $resBlockMissing['body']['data'] === null
    && ($resBlockMissing['body']['error']['code'] ?? null) === 'not_found',
    "26. DELETE /api/run-sheets/{id}/blocks/999999 returns 404 with error.code = 'not_found'",
    $passes,
    $failures
);

// 27. DELETE /api/run-sheets/{id} on the non-empty case-23 sheet returns 400 with error.code = 'cannot_delete_non_empty'
$resSheetNonEmpty = dispatchRequest($app, 'DELETE', "/api/run-sheets/{$createdSheetId}");
assertTest(
    $resSheetNonEmpty['status'] === 400
    && array_key_exists('data', $resSheetNonEmpty['body'])
    && $resSheetNonEmpty['body']['data'] === null
    && ($resSheetNonEmpty['body']['error']['code'] ?? null) === 'cannot_delete_non_empty',
    "27. DELETE /api/run-sheets/{id} on non-empty sheet returns 400 with error.code = 'cannot_delete_non_empty'",
    $passes,
    $failures
);

// 28. GET /api/tickets returns 200 with envelope {data: [...], error: null}
$resTicketList = dispatchRequest($app, 'GET', '/api/tickets');
assertTest(
    $resTicketList['status'] === 200
    && is_array($resTicketList['body'])
    && array_key_exists('data', $resTicketList['body'])
    && is_array($resTicketList['body']['data'])
    && array_key_exists('error', $resTicketList['body'])
    && $resTicketList['body']['error'] === null,
    "28. GET /api/tickets returns 200 with envelope {data: [...], error: null}",
    $passes,
    $failures
);

// 29. POST /api/tickets with a valid body (title set) returns 201 and the created ticket in data
$resTicketCreate = dispatchRequest($app, 'POST', '/api/tickets', [
    'title' => 'Boiler pressure low at 229-104',
]);
$createdTicketId = (int) ($resTicketCreate['body']['data']['id'] ?? 0);
assertTest(
    $resTicketCreate['status'] === 201
    && $createdTicketId > 0
    && ($resTicketCreate['body']['data']['title'] ?? null) === 'Boiler pressure low at 229-104'
    && array_key_exists('error', $resTicketCreate['body'])
    && $resTicketCreate['body']['error'] === null,
    "29. POST /api/tickets with a valid body (title set) returns 201 and created ticket in data",
    $passes,
    $failures
);

// 30. POST /api/tickets with an empty body returns 400 with error.code = 'validation_error'
$resTicketEmpty = dispatchRequest($app, 'POST', '/api/tickets', []);
assertTest(
    $resTicketEmpty['status'] === 400
    && array_key_exists('data', $resTicketEmpty['body'])
    && $resTicketEmpty['body']['data'] === null
    && ($resTicketEmpty['body']['error']['code'] ?? null) === 'validation_error',
    "30. POST /api/tickets with an empty body returns 400 with error.code = 'validation_error'",
    $passes,
    $failures
);

// 31. GET /api/tickets/999999 returns 404 with error.code = 'not_found'
$resTicketMissing = dispatchRequest($app, 'GET', '/api/tickets/999999');
assertTest(
    $resTicketMissing['status'] === 404
    && array_key_exists('data', $resTicketMissing['body'])
    && $resTicketMissing['body']['data'] === null
    && ($resTicketMissing['body']['error']['code'] ?? null) === 'not_found',
    "31. GET /api/tickets/999999 returns 404 with error.code = 'not_found'",
    $passes,
    $failures
);

// 32. POST /api/tickets/{id}/children on the case-29 ticket returns 201 and created child in data
$resTicketChild = dispatchRequest($app, 'POST', "/api/tickets/{$createdTicketId}/children", [
    'title' => 'Replace relief valve',
]);
$createdChildId = (int) ($resTicketChild['body']['data']['id'] ?? 0);
assertTest(
    $resTicketChild['status'] === 201
    && $createdChildId > 0
    && (int) ($resTicketChild['body']['data']['parent_ticket_id'] ?? 0) === $createdTicketId
    && array_key_exists('error', $resTicketChild['body'])
    && $resTicketChild['body']['error'] === null,
    "32. POST /api/tickets/{id}/children returns 201 and created child in data",
    $passes,
    $failures
);

// 33. POST /api/tickets/{id}/related on case-29 ticket with related_ticket_id = case-32 child returns 201
$resTicketRelated = dispatchRequest($app, 'POST', "/api/tickets/{$createdTicketId}/related", [
    'related_ticket_id' => $createdChildId,
]);
assertTest(
    $resTicketRelated['status'] === 201
    && array_key_exists('data', $resTicketRelated['body'])
    && array_key_exists('error', $resTicketRelated['body'])
    && $resTicketRelated['body']['error'] === null,
    "33. POST /api/tickets/{id}/related returns 201 on happy path",
    $passes,
    $failures
);

// 34. GET /api/jobs returns 200 with envelope {data: [...], error: null}
$resJobList = dispatchRequest($app, 'GET', '/api/jobs');
assertTest(
    $resJobList['status'] === 200
    && is_array($resJobList['body'])
    && array_key_exists('data', $resJobList['body'])
    && is_array($resJobList['body']['data'])
    && array_key_exists('error', $resJobList['body'])
    && $resJobList['body']['error'] === null,
    "34. GET /api/jobs returns 200 with envelope {data: [...], error: null}",
    $passes,
    $failures
);

// 35. POST /api/jobs with a valid body returns 201 and the created job in data
$resJobCreate = dispatchRequest($app, 'POST', '/api/jobs', [
    'title' => 'Inspect boiler 229-104',
]);
$createdJobId = (int) ($resJobCreate['body']['data']['id'] ?? 0);
assertTest(
    $resJobCreate['status'] === 201
    && $createdJobId > 0
    && ($resJobCreate['body']['data']['title'] ?? null) === 'Inspect boiler 229-104'
    && array_key_exists('error', $resJobCreate['body'])
    && $resJobCreate['body']['error'] === null,
    "35. POST /api/jobs with a valid body returns 201 and created job in data",
    $passes,
    $failures
);

// 36. GET /api/jobs/999999 returns 404 with error.code = 'not_found'
$resJobMissing = dispatchRequest($app, 'GET', '/api/jobs/999999');
assertTest(
    $resJobMissing['status'] === 404
    && array_key_exists('data', $resJobMissing['body'])
    && $resJobMissing['body']['data'] === null
    && ($resJobMissing['body']['error']['code'] ?? null) === 'not_found',
    "36. GET /api/jobs/999999 returns 404 with error.code = 'not_found'",
    $passes,
    $failures
);

// 37. POST /api/jobs/{id}/parts-used on the case-35 job with part_name set returns 201 and created part row in data
$resJobPart = dispatchRequest($app, 'POST', "/api/jobs/{$createdJobId}/parts-used", [
    'part_name' => '1/2 inch brass union',
    'quantity' => 2,
]);
assertTest(
    $resJobPart['status'] === 201
    && isset($resJobPart['body']['data']['id'])
    && ($resJobPart['body']['data']['part_name'] ?? null) === '1/2 inch brass union'
    && array_key_exists('error', $resJobPart['body'])
    && $resJobPart['body']['error'] === null,
    "37. POST /api/jobs/{id}/parts-used returns 201 and created part row in data",
    $passes,
    $failures
);

// 38. POST /api/jobs/{id}/notes on the case-35 job with an EMPTY note_text returns 400 with error.code = 'bad_request'
$resJobEmptyNote = dispatchRequest($app, 'POST', "/api/jobs/{$createdJobId}/notes", [
    'note_text' => '   ',
]);
assertTest(
    $resJobEmptyNote['status'] === 400
    && array_key_exists('data', $resJobEmptyNote['body'])
    && $resJobEmptyNote['body']['data'] === null
    && ($resJobEmptyNote['body']['error']['code'] ?? null) === 'bad_request',
    "38. POST /api/jobs/{id}/notes with EMPTY note_text returns 400 with error.code = 'bad_request'",
    $passes,
    $failures
);

// 39. POST /api/jobs/sync with an empty mutations array returns 200 and data.synced_count is 0
$resJobSync = dispatchRequest($app, 'POST', '/api/jobs/sync', [
    'mutations' => [],
]);
assertTest(
    $resJobSync['status'] === 200
    && ($resJobSync['body']['data']['synced_count'] ?? -1) === 0
    && ($resJobSync['body']['data']['total_submitted'] ?? -1) === 0
    && array_key_exists('error', $resJobSync['body'])
    && $resJobSync['body']['error'] === null,
    "39. POST /api/jobs/sync with empty mutations array returns 200 and data.synced_count is 0",
    $passes,
    $failures
);

// 40. GET /api/parts returns 200 with envelope {data: [...], error: null}
$resPartList = dispatchRequest($app, 'GET', '/api/parts');
assertTest(
    $resPartList['status'] === 200
    && is_array($resPartList['body'])
    && array_key_exists('data', $resPartList['body'])
    && is_array($resPartList['body']['data'])
    && array_key_exists('error', $resPartList['body'])
    && $resPartList['body']['error'] === null,
    "40. GET /api/parts returns 200 with envelope {data: [...], error: null}",
    $passes,
    $failures
);

// 41. POST /api/parts with a valid body returns 201 and the created part in data
$resPartCreate = dispatchRequest($app, 'POST', '/api/parts', [
    'name' => 'Capacitor 35/5 uF',
    'part_number' => 'CAP-35-5',
    'quantity_on_hand' => 5,
    'stockpile_id' => $seededStockpileId,
]);
$createdPartId = (int) ($resPartCreate['body']['data']['id'] ?? 0);
assertTest(
    $resPartCreate['status'] === 201
    && $createdPartId > 0
    && ($resPartCreate['body']['data']['name'] ?? null) === 'Capacitor 35/5 uF'
    && array_key_exists('error', $resPartCreate['body'])
    && $resPartCreate['body']['error'] === null,
    "41. POST /api/parts with a valid body returns 201 and created part in data",
    $passes,
    $failures
);

// 42. GET /api/parts/999999 returns 404 with error.code = 'not_found'
$resPartMissing = dispatchRequest($app, 'GET', '/api/parts/999999');
assertTest(
    $resPartMissing['status'] === 404
    && array_key_exists('data', $resPartMissing['body'])
    && $resPartMissing['body']['data'] === null
    && ($resPartMissing['body']['error']['code'] ?? null) === 'not_found',
    "42. GET /api/parts/999999 returns 404 with error.code = 'not_found'",
    $passes,
    $failures
);

// 43. POST /api/parts/{id}/use on the case-41 part with quantity 1 returns 200 and result in data
$resPartUse = dispatchRequest($app, 'POST', "/api/parts/{$createdPartId}/use", [
    'quantity' => 1,
    'stockpile_id' => $seededStockpileId,
]);
assertTest(
    $resPartUse['status'] === 200
    && (int) ($resPartUse['body']['data']['quantity_used'] ?? 0) === 1
    && (int) ($resPartUse['body']['data']['new_quantity'] ?? -1) === 4
    && array_key_exists('error', $resPartUse['body'])
    && $resPartUse['body']['error'] === null,
    "43. POST /api/parts/{id}/use with quantity 1 returns 200 and result in data",
    $passes,
    $failures
);

// 44. POST /api/stockpiles with a valid body returns 201 and created stockpile in data
$resStockpileCreate = dispatchRequest($app, 'POST', '/api/stockpiles', [
    'name' => 'Van 2',
    'location' => 'Service Van 2',
]);
assertTest(
    $resStockpileCreate['status'] === 201
    && (int) ($resStockpileCreate['body']['data']['id'] ?? 0) > 0
    && ($resStockpileCreate['body']['data']['name'] ?? null) === 'Van 2'
    && array_key_exists('error', $resStockpileCreate['body'])
    && $resStockpileCreate['body']['error'] === null,
    "44. POST /api/stockpiles with a valid body returns 201 and created stockpile in data",
    $passes,
    $failures
);

// 45. POST /api/shopping-lists/from-tickets with an empty body returns 400 with error.code = 'validation_error'
$resShoppingEmpty = dispatchRequest($app, 'POST', '/api/shopping-lists/from-tickets', []);
assertTest(
    $resShoppingEmpty['status'] === 400
    && array_key_exists('data', $resShoppingEmpty['body'])
    && $resShoppingEmpty['body']['data'] === null
    && ($resShoppingEmpty['body']['error']['code'] ?? null) === 'validation_error',
    "45. POST /api/shopping-lists/from-tickets with empty body returns 400 with error.code = 'validation_error'",
    $passes,
    $failures
);

// 46. GET /api/weather/rain-check?date=2026-12-03 returns 200 and data carries date = '2026-12-03' and a rain_expected key
$resWeather = dispatchRequest($app, 'GET', '/api/weather/rain-check?date=2026-12-03');
assertTest(
    $resWeather['status'] === 200
    && is_array($resWeather['body'])
    && is_array($resWeather['body']['data'] ?? null)
    && ($resWeather['body']['data']['date'] ?? null) === '2026-12-03'
    && array_key_exists('rain_expected', $resWeather['body']['data'])
    && is_bool($resWeather['body']['data']['rain_expected'])
    && count($resWeather['body']['data']) === 2
    && array_key_exists('error', $resWeather['body'])
    && $resWeather['body']['error'] === null,
    "46. GET /api/weather/rain-check?date=2026-12-03 returns 200 and data carries date = '2026-12-03' and rain_expected",
    $passes,
    $failures
);

// 47. POST /api/photos with NO uploaded file returns 400 with error.code = 'invalid_upload'
$resPhotoEmpty = dispatchRequest($app, 'POST', '/api/photos');
assertTest(
    $resPhotoEmpty['status'] === 400
    && array_key_exists('data', $resPhotoEmpty['body'])
    && $resPhotoEmpty['body']['data'] === null
    && ($resPhotoEmpty['body']['error']['code'] ?? null) === 'invalid_upload',
    "47. POST /api/photos with NO uploaded file returns 400 with error.code = 'invalid_upload'",
    $passes,
    $failures
);

// 48. POST /api/photos with a valid small image returns 201 and data carries url
$tmpPhoto = tempnam(sys_get_temp_dir(), 'hvachome_test_photo_') . '.jpg';
if (function_exists('imagecreatetruecolor')) {
    $img = imagecreatetruecolor(2, 2);
    imagejpeg($img, $tmpPhoto, 85);
    imagedestroy($img);
} else {
    file_put_contents($tmpPhoto, base64_decode('/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA='));
}
$uploadedPhoto = new UploadedFile($tmpPhoto, 'test.jpg', 'image/jpeg', filesize($tmpPhoto), UPLOAD_ERR_OK);
$resPhotoValid = dispatchRequest($app, 'POST', '/api/photos', null, ['photo' => $uploadedPhoto]);
$uploadedUrl = (string) ($resPhotoValid['body']['data']['url'] ?? '');
assertTest(
    $resPhotoValid['status'] === 201
    && str_starts_with($uploadedUrl, '/uploads/')
    && array_key_exists('error', $resPhotoValid['body'])
    && $resPhotoValid['body']['error'] === null,
    "48. POST /api/photos with a valid small image returns 201 and data carries url",
    $passes,
    $failures
);
@unlink($tmpPhoto);
if ($uploadedUrl !== '') {
    @unlink(dirname(__DIR__) . '/public' . $uploadedUrl);
}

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
