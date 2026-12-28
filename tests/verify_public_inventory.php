<?php

declare(strict_types=1);

require __DIR__ . '/../vendor/autoload.php';

use App\Db;
use App\Models\Equipment;
use App\Models\Part;
use App\Models\Stockpile;
use App\Models\Supplier;
use App\Routes;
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

echo "=== Running Public Inventory API Verification Tests ===\n\n";

$testDbPath = __DIR__ . '/public_inventory_test.sqlite';
if (file_exists($testDbPath)) {
    unlink($testDbPath);
}

$pdo = new PDO("sqlite:{$testDbPath}");
$pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
$pdo->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);
$pdo->exec('PRAGMA foreign_keys = ON;');
Db::setPdo($pdo);
Db::ensureSqliteSchema($pdo);
$unitCols = array_column($pdo->query("PRAGMA table_info(unit)")->fetchAll(), 'name');
if (!in_array('default_set_id', $unitCols, true)) {
    $pdo->exec("ALTER TABLE unit ADD COLUMN default_set_id INTEGER NULL");
}
if (!in_array('comments', $unitCols, true)) {
    $pdo->exec("ALTER TABLE unit ADD COLUMN comments TEXT NULL");
}

// Seed representative domain data including sensitive fields that must be stripped publicly
Db::execute(
    "INSERT INTO users (id, name, email, password_hash, role, api_token, is_active) VALUES (1, 'Tech Joe', 'joe@hvachome.local', 'hash', 'tech', 'test-tech-token', 1)"
);
Db::execute(
    "INSERT INTO complexes (id, slug, name, notes) VALUES (1, 'bd', 'BD Complex', 'Internal complex note')"
);
Db::execute(
    "INSERT INTO default_sets (id, complex_id, complex_slug, name, unit_type, is_default, appliances_json, notes) VALUES (1, 1, 'bd', 'BD Standard', 'apartment', 1, '[]', 'Internal default set note')"
);
Db::execute(
    "INSERT INTO building (id, complex_id, name, address, comments, external_id) VALUES (1, 1, '1719 Bath Road', '1719 Bath Rd', 'Gate code 4321', 'EXT-B1')"
);
Db::execute(
    "INSERT INTO building (id, complex_id, name, address, comments) VALUES (2, 1, '511 Days Road', '511 Days Rd', 'Basement key with super')"
);
Db::execute(
    "INSERT INTO unit (id, building_id, unit_number, floor, default_set_id, comments) VALUES (1, 1, '101', '1', 1, 'Tenant John Doe 555-0199')"
);
Db::execute(
    "INSERT INTO unit (id, building_id, unit_number, floor, default_set_id, comments) VALUES (2, 2, '202', '2', 1, 'Dog inside')"
);

$supplier = Supplier::create([
    'name' => 'Wolseley HVAC Supply',
    'contact_name' => 'Bob Manager',
    'phone' => '613-555-8899',
    'email' => 'bob@wolseley.test',
    'address' => '999 Supply Rd',
    'hours' => '7am-5pm',
    'account_number' => 'ACCT-998877',
]);

$sp1 = Stockpile::create([
    'name' => '511 Days Rd Storage',
    'location' => '511 Days Rd',
    'building_id' => 2,
    'notes' => 'Central parts depot',
]);

$part = Part::create([
    'name' => 'Askoll Drain Pump',
    'part_number' => 'A16944601',
    'category' => 'Appliance',
    'description' => 'Dishwasher drain pump',
    'compatible_models' => ['FFCD2418US3A'],
    'quantity_on_hand' => 4,
    'reorder_point' => 2,
    'unit_cost' => 42.50,
    'preferred_supplier_id' => (int) $supplier['id'],
    'price_history' => [
        ['date' => '2026-11-01', 'price' => 42.50, 'supplier' => 'Wolseley HVAC Supply'],
    ],
]);
Db::execute(
    "INSERT INTO part_stockpile (part_id, stockpile_id, quantity, minimum, status) VALUES (?, ?, 4, 2, 'available')",
    [(int) $part['id'], (int) $sp1['id']]
);

// Equipment row WITH serial_number
Db::execute(
    "INSERT INTO equipment (id, name, category, brand, model_number, serial_number, stockpile_id, status, notes, created_at, updated_at)
     VALUES (1, 'Vacuum Pump', 'HVAC Tool', 'Yellow Jacket', '93600', 'SN-EQUIP-9911', ?, 'available', 'Internal tool note', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)",
    [(int) $sp1['id']]
);

// Stored appliance at stockpile WITH serial_number and portfolio appliance WITH serial_number
Db::execute(
    "INSERT INTO appliance (id, property_id, building_id, unit_id, stockpile_id, name, type, brand, model_number, serial_number, status, notes)
     VALUES (1, 1, 1, 1, NULL, 'Unit 101 Fridge', 'Fridge', 'Frigidaire', 'FFHT1826LS9', 'SN-PORTFOLIO-111', 'operational', 'Internal fridge note')"
);
Db::execute(
    "INSERT INTO appliance (id, property_id, building_id, unit_id, stockpile_id, name, type, brand, model_number, serial_number, status, notes)
     VALUES (2, 2, 2, NULL, ?, 'Donor Fridge', 'Fridge', 'Frigidaire', 'FFHT1826LS9', 'SN-STORED-222', 'stored', 'Donor note')",
    [(int) $sp1['id']]
);
// Vacant unit + appliance carrying fake serial_number and rating_plate_url for harvest-candidates test
Db::execute(
    "INSERT INTO unit (id, building_id, unit_number, occupancy_status)
     VALUES (999, 1, '202', 'vacant')"
);
Db::execute(
    "INSERT INTO appliance (id, property_id, building_id, unit_id, stockpile_id, name, type, brand, model_number, serial_number, rating_plate_url, status, notes)
     VALUES (3, 1, 1, 999, NULL, 'Vacant Unit 202 Range', 'Range', 'GE', 'FAKE-MOD-202', 'FAKE-SN-HARVEST-333', 'https://example.invalid/fake-plate-333.jpg', 'operational', 'Fake harvest note')"
);

$app = AppFactory::create();
$app->addBodyParsingMiddleware();
$app->addRoutingMiddleware();
Routes::register($app);

$reqFactory = new ServerRequestFactory();

$send = static function (string $method, string $uri, ?string $token = null) use ($app, $reqFactory): array {
    $req = $reqFactory->createServerRequest($method, $uri);
    if ($token !== null) {
        $req = $req->withHeader('Authorization', 'Bearer ' . $token);
    }
    try {
        $res = $app->handle($req);
        $status = $res->getStatusCode();
        $body = (string) $res->getBody();
        $json = json_decode($body, true);
        return ['status' => $status, 'body' => $body, 'json' => $json];
    } catch (\Slim\Exception\HttpNotFoundException $e) {
        return ['status' => 404, 'body' => '', 'json' => null];
    } catch (\Slim\Exception\HttpMethodNotAllowedException $e) {
        return ['status' => 405, 'body' => '', 'json' => null];
    }
};

$spId = (int) $sp1['id'];
$partId = (int) $part['id'];

// 1. All 10 public GET routes respond 200 without Authorization header
$publicRoutes = [
    'GET /api/public/inventory' => '/api/public/inventory',
    'GET /api/public/parts' => '/api/public/parts',
    'GET /api/public/parts/{id}' => "/api/public/parts/{$partId}",
    'GET /api/public/parts/harvest-candidates' => '/api/public/parts/harvest-candidates',
    'GET /api/public/stockpiles' => '/api/public/stockpiles',
    'GET /api/public/stockpiles/{id}/parts' => "/api/public/stockpiles/{$spId}/parts",
    'GET /api/public/stockpiles/{id}/appliances' => "/api/public/stockpiles/{$spId}/appliances",
    'GET /api/public/stockpiles/{id}/equipment' => "/api/public/stockpiles/{$spId}/equipment",
    'GET /api/public/stockpiles/{id}/count-history' => "/api/public/stockpiles/{$spId}/count-history",
    'GET /api/public/suppliers' => '/api/public/suppliers',
];

$responses = [];
foreach ($publicRoutes as $label => $uri) {
    $r = $send('GET', $uri);
    $responses[$label] = $r;
    assertTest($r['status'] === 200 && is_array($r['json']) && array_key_exists('error', $r['json']) && $r['json']['error'] === null, "{$label} responds 200 with envelope without token", $passes, $failures);
}

// 2. Public inventory matches authed inventory counts and keeps logs = []
$authInv = $send('GET', '/api/inventory', 'test-tech-token');
$pubInv = $responses['GET /api/public/inventory'];
$pubInvData = $pubInv['json']['data'] ?? [];
$authInvData = $authInv['json']['data'] ?? [];
assertTest(
    $pubInv['status'] === 200
    && count($pubInvData['properties'] ?? []) === count($authInvData['properties'] ?? [])
    && count($pubInvData['units'] ?? []) === count($authInvData['units'] ?? [])
    && count($pubInvData['appliances'] ?? []) === count($authInvData['appliances'] ?? [])
    && ($pubInvData['logs'] ?? null) === [],
    'GET /api/public/inventory matches authed counts and returns logs = []',
    $passes,
    $failures
);

// 3. Projection checks — sensitive/private fields stripped from every public response
$pubParts = $responses['GET /api/public/parts']['json']['data'] ?? [];
$firstPart = $pubParts[0] ?? [];
assertTest(
    $responses['GET /api/public/parts']['status'] === 200
    && !empty($firstPart)
    && !array_key_exists('price_history', $firstPart)
    && !array_key_exists('unit_cost', $firstPart)
    && !array_key_exists('preferred_supplier_phone', $firstPart)
    && !array_key_exists('preferred_supplier_hours', $firstPart)
    && !array_key_exists('phone', $firstPart['preferred_supplier'] ?? [])
    && !array_key_exists('hours', $firstPart['preferred_supplier'] ?? []),
    'GET /api/public/parts strips price_history, unit_cost, and supplier phone/hours',
    $passes,
    $failures
);

$pubPartShow = $responses['GET /api/public/parts/{id}']['json']['data'] ?? [];
assertTest(
    $responses['GET /api/public/parts/{id}']['status'] === 200
    && ($pubPartShow['id'] ?? 0) === $partId
    && !array_key_exists('price_history', $pubPartShow)
    && !array_key_exists('unit_cost', $pubPartShow),
    'GET /api/public/parts/{id} strips price_history and unit_cost',
    $passes,
    $failures
);

$pubHarvest = $responses['GET /api/public/parts/harvest-candidates']['json']['data'] ?? [];
$firstHarvest = $pubHarvest[0] ?? [];
assertTest(
    $responses['GET /api/public/parts/harvest-candidates']['status'] === 200
    && !empty($firstHarvest)
    && !array_key_exists('serial_number', $firstHarvest)
    && !array_key_exists('serialNumber', $firstHarvest)
    && !array_key_exists('rating_plate_url', $firstHarvest)
    && !array_key_exists('ratingPlateUrl', $firstHarvest)
    && !array_key_exists('notes', $firstHarvest)
    && array_key_exists('name', $firstHarvest)
    && array_key_exists('brand', $firstHarvest)
    && array_key_exists('model_number', $firstHarvest)
    && array_key_exists('building_name', $firstHarvest)
    && array_key_exists('unit_number', $firstHarvest),
    'GET /api/public/parts/harvest-candidates strips serial_number, serialNumber, rating_plate_url, ratingPlateUrl, and notes while preserving identifying fields',
    $passes,
    $failures
);

$pubSpParts = $responses['GET /api/public/stockpiles/{id}/parts']['json']['data'] ?? [];
$firstSpPart = $pubSpParts[0] ?? [];
assertTest(
    $responses['GET /api/public/stockpiles/{id}/parts']['status'] === 200
    && !empty($firstSpPart)
    && ($firstSpPart['part_id'] ?? 0) === $partId
    && ($firstSpPart['quantity'] ?? 0) === 4
    && !array_key_exists('unit_cost', $firstSpPart),
    'GET /api/public/stockpiles/{id}/parts matches quantity and strips unit_cost',
    $passes,
    $failures
);

$pubSuppliers = $responses['GET /api/public/suppliers']['json']['data'] ?? [];
$firstSup = $pubSuppliers[0] ?? [];
assertTest(
    $responses['GET /api/public/suppliers']['status'] === 200
    && array_keys($firstSup) === ['id', 'name']
    && ($firstSup['name'] ?? '') === 'Wolseley HVAC Supply',
    'GET /api/public/suppliers returns ONLY id and name (strips contact/phone/email/address/hours/account_number)',
    $passes,
    $failures
);

$pubEquip = $responses['GET /api/public/stockpiles/{id}/equipment']['json']['data'] ?? [];
$firstEquip = $pubEquip[0] ?? [];
assertTest(
    $responses['GET /api/public/stockpiles/{id}/equipment']['status'] === 200
    && !empty($firstEquip)
    && !array_key_exists('serialNumber', $firstEquip)
    && !array_key_exists('serial_number', $firstEquip),
    'GET /api/public/stockpiles/{id}/equipment strips serialNumber',
    $passes,
    $failures
);

$pubSpApps = $responses['GET /api/public/stockpiles/{id}/appliances']['json']['data'] ?? [];
$firstSpApp = $pubSpApps[0] ?? [];
assertTest(
    $responses['GET /api/public/stockpiles/{id}/appliances']['status'] === 200
    && !empty($firstSpApp)
    && !array_key_exists('serial_number', $firstSpApp)
    && !array_key_exists('serialNumber', $firstSpApp),
    'GET /api/public/stockpiles/{id}/appliances strips serial_number and serialNumber',
    $passes,
    $failures
);

$firstPortApp = $pubInvData['appliances'][0] ?? [];
$firstPortUnit = $pubInvData['units'][0] ?? [];
$firstPortProp = $pubInvData['properties'][0] ?? [];
assertTest(
    $pubInv['status'] === 200
    && !empty($firstPortApp)
    && !empty($firstPortUnit)
    && !empty($firstPortProp)
    && !array_key_exists('serialNumber', $firstPortApp)
    && !array_key_exists('serial_number', $firstPortApp)
    && !array_key_exists('notes', $firstPortApp)
    && !array_key_exists('comments', $firstPortUnit)
    && !array_key_exists('comments', $firstPortProp)
    && !array_key_exists('externalId', $firstPortProp),
    'GET /api/public/inventory strips appliance serialNumber/notes, unit comments, and property comments/externalId',
    $passes,
    $failures
);

// 4. Authed routes still return 401 without a token
foreach (['/api/parts', '/api/stockpiles', "/api/stockpiles/{$spId}/parts", '/api/inventory'] as $authedUri) {
    $r = $send('GET', $authedUri);
    assertTest($r['status'] === 401, "Authed {$authedUri} still returns 401 without token", $passes, $failures);
}

// 5. POST to /api/public/* does NOT match a route (404/405)
foreach (['/api/public/parts', '/api/public/stockpiles'] as $postUri) {
    $r = $send('POST', $postUri);
    assertTest(in_array($r['status'], [404, 405], true), "POST {$postUri} rejected with 404/405 (got {$r['status']})", $passes, $failures);
}

// 6. Unknown stockpile id returns 404 not_found
$r404 = $send('GET', '/api/public/stockpiles/99999/parts');
assertTest($r404['status'] === 404 && ($r404['json']['error']['code'] ?? '') === 'not_found', 'GET /api/public/stockpiles/99999/parts returns 404 not_found', $passes, $failures);

// Cleanup SQLite test file
if (file_exists($testDbPath)) {
    unlink($testDbPath);
}

echo "\n========================================\n";
echo "Public Inventory Tests: " . count($passes) . " Passed, " . count($failures) . " Failed\n";
echo "========================================\n";

exit(count($failures) > 0 ? 1 : 0);
