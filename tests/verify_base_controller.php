<?php

declare(strict_types=1);

require __DIR__ . '/../vendor/autoload.php';

use App\Config;
use App\Controllers\BuyListController;
use App\Controllers\IntakeController;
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

$app = AppFactory::create();
$app->addBodyParsingMiddleware();
$app->get('/api/buy-list/manual', [BuyListController::class, 'listManual']);
$app->post('/api/buy-list/manual', [BuyListController::class, 'createManual']);
$app->delete('/api/buy-list/manual/{id}', [BuyListController::class, 'deleteManual']);
$app->post('/api/intake', [IntakeController::class, 'intake']);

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
