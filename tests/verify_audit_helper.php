<?php

declare(strict_types=1);

require __DIR__ . '/../vendor/autoload.php';

use App\Db;
use App\Models\AuditHelper;

$passes = [];
$failures = [];

function assertTest(bool $condition, string $description, array &$passes, array &$failures): void {
    if ($condition) {
        $passes[] = $description;
        echo "[PASS] {$description}\n";
    } else {
        $failures[] = $description;
        echo "[FAIL] {$description}\n";
    }
}

echo "=== Running AuditHelper Verification ===\n\n";

$entityType = 'audit_helper_test';
$maxRow = Db::fetchOne(
    'SELECT COALESCE(MAX(entity_id), 999000) AS m FROM correction WHERE entity_type = ?',
    [$entityType]
);
$entityId = (int) ($maxRow['m'] ?? 999000) + 1;

$current = [
    'name' => 'Old Part',
    'category' => 'Electrical',
    'description' => null,
    'config' => ['a' => 1],
    'untouched' => 'keep',
];

$data = [
    'name' => 'New Part',
    'category' => 'Electrical',
    'description' => 'Added description',
    'config' => ['a' => 1, 'b' => 2],
];

$allowedFields = ['name', 'category', 'description', 'config', 'untouched'];

$normalize = static function (string $field, mixed $value): mixed {
    if ($field === 'config' && is_array($value)) {
        return json_encode($value, JSON_UNESCAPED_SLASHES);
    }
    return $value;
};

[$changed, $normalized] = AuditHelper::diffAndRecord(
    $entityType,
    $entityId,
    $current,
    $data,
    $allowedFields,
    7,
    'Unit test audit reason',
    $normalize
);

$rows = Db::fetchAll(
    'SELECT * FROM correction WHERE entity_type = ? AND entity_id = ? ORDER BY id ASC',
    [$entityType, $entityId]
);

$nameRows = array_values(array_filter($rows, fn($r) => $r['field_name'] === 'name'));
assertTest(
    count($nameRows) === 1
    && $nameRows[0]['entity_type'] === $entityType
    && (int)$nameRows[0]['entity_id'] === $entityId
    && $nameRows[0]['old_value'] === 'Old Part'
    && $nameRows[0]['new_value'] === 'New Part'
    && ($changed['name'] ?? null) === 'New Part',
    "1. Changed field produces exactly 1 correction row with right entity/id/field/old/new and appears in \$changed",
    $passes,
    $failures
);

$catRows = array_values(array_filter($rows, fn($r) => $r['field_name'] === 'category'));
assertTest(
    count($catRows) === 0
    && ($normalized['category'] ?? null) === 'Electrical'
    && !array_key_exists('category', $changed),
    "2. Unchanged field produces NO correction row, appears in \$normalized, and does NOT appear in \$changed",
    $passes,
    $failures
);

$untouchedRows = array_values(array_filter($rows, fn($r) => $r['field_name'] === 'untouched'));
assertTest(
    count($untouchedRows) === 0
    && !array_key_exists('untouched', $changed)
    && !array_key_exists('untouched', $normalized),
    "3. Absent field appears in neither \$changed nor \$normalized and produces NO correction row",
    $passes,
    $failures
);

$configRows = array_values(array_filter($rows, fn($r) => $r['field_name'] === 'config'));
$expectedJson = '{"a":1,"b":2}';
assertTest(
    count($configRows) === 1
    && $configRows[0]['old_value'] === '{"a":1}'
    && $configRows[0]['new_value'] === $expectedJson
    && ($changed['config'] ?? null) === $expectedJson
    && ($normalized['config'] ?? null) === $expectedJson,
    "4. Normalizer is applied: JSON-array new value is recorded and returned as its JSON string",
    $passes,
    $failures
);

$descRows = array_values(array_filter($rows, fn($r) => $r['field_name'] === 'description'));
assertTest(
    count($descRows) === 1
    && $descRows[0]['old_value'] === ''
    && $descRows[0]['new_value'] === 'Added description',
    "5. Null old value records as '' (string-cast), matching Part/Watch behavior",
    $passes,
    $failures
);

assertTest(
    count($rows) === 3
    && $nameRows[0]['reason'] === 'Unit test audit reason'
    && (int)$nameRows[0]['changed_by_user_id'] === 7
    && $configRows[0]['reason'] === 'Unit test audit reason'
    && (int)$configRows[0]['changed_by_user_id'] === 7
    && $descRows[0]['reason'] === 'Unit test audit reason'
    && (int)$descRows[0]['changed_by_user_id'] === 7,
    "6. \$reason and \$userId pass through to every correction row verbatim",
    $passes,
    $failures
);



// 7. Null preserved ($preserveNulls = true)
$entityIdNull = $entityId + 1;
$nullCurrent = [
    'to_val' => null,
    'to_null' => 'existing',
    'stay_null' => null,
];
$nullData = [
    'to_val' => 'filled',
    'to_null' => null,
    'stay_null' => null,
];
[$nullChanged, $nullNormalized] = AuditHelper::diffAndRecord(
    $entityType,
    $entityIdNull,
    $nullCurrent,
    $nullData,
    ['to_val', 'to_null', 'stay_null'],
    7,
    'Family B null test',
    null,
    null,
    true
);
$nullRows = Db::fetchAll(
    'SELECT * FROM correction WHERE entity_type = ? AND entity_id = ? ORDER BY id ASC',
    [$entityType, $entityIdNull]
);
$toValRows = array_values(array_filter($nullRows, fn($r) => $r['field_name'] === 'to_val'));
$toNullRows = array_values(array_filter($nullRows, fn($r) => $r['field_name'] === 'to_null'));
$stayNullRows = array_values(array_filter($nullRows, fn($r) => $r['field_name'] === 'stay_null'));
assertTest(
    count($nullRows) === 2
    && count($toValRows) === 1 && $toValRows[0]['old_value'] === null && $toValRows[0]['new_value'] === 'filled'
    && count($toNullRows) === 1 && $toNullRows[0]['old_value'] === 'existing' && $toNullRows[0]['new_value'] === null
    && count($stayNullRows) === 0
    && count($nullChanged) === 2 && array_key_exists('to_null', $nullChanged) && $nullChanged['to_null'] === null,
    "7. Null preserved (\$preserveNulls = true): null->val records old as NULL, val->null records new as NULL, null->null records NOTHING",
    $passes,
    $failures
);

// 8. Per-field reason callback + explicit $reason override
$entityIdReasonDefault = $entityId + 2;
$entityIdReasonOverride = $entityId + 3;
$reasonFor = static fn(string $field): string => "Updated {$field} on block #99";
AuditHelper::diffAndRecord(
    $entityType,
    $entityIdReasonDefault,
    ['title' => 'A'],
    ['title' => 'B'],
    ['title'],
    7,
    null,
    null,
    $reasonFor,
    true
);
AuditHelper::diffAndRecord(
    $entityType,
    $entityIdReasonOverride,
    ['title' => 'A'],
    ['title' => 'B'],
    ['title'],
    7,
    'Explicit override reason',
    null,
    $reasonFor,
    true
);
$reasonDefaultRows = Db::fetchAll(
    'SELECT * FROM correction WHERE entity_type = ? AND entity_id = ? ORDER BY id ASC',
    [$entityType, $entityIdReasonDefault]
);
$reasonOverrideRows = Db::fetchAll(
    'SELECT * FROM correction WHERE entity_type = ? AND entity_id = ? ORDER BY id ASC',
    [$entityType, $entityIdReasonOverride]
);
assertTest(
    count($reasonDefaultRows) === 1
    && $reasonDefaultRows[0]['reason'] === 'Updated title on block #99'
    && count($reasonOverrideRows) === 1
    && $reasonOverrideRows[0]['reason'] === 'Explicit override reason',
    "8. Per-field reason: \$reasonFor supplies default when \$reason is null; explicit \$reason overrides the callback",
    $passes,
    $failures
);

// 9. Default still string-casts ($preserveNulls = false)
$entityIdDefaultCast = $entityId + 4;
AuditHelper::diffAndRecord(
    $entityType,
    $entityIdDefaultCast,
    ['notes' => null],
    ['notes' => 'added'],
    ['notes'],
    7,
    'Family A string-cast guard'
);
$defaultCastRows = Db::fetchAll(
    'SELECT * FROM correction WHERE entity_type = ? AND entity_id = ? ORDER BY id ASC',
    [$entityType, $entityIdDefaultCast]
);
assertTest(
    count($defaultCastRows) === 1
    && $defaultCastRows[0]['old_value'] === ''
    && $defaultCastRows[0]['new_value'] === 'added',
    "9. Default still string-casts (\$preserveNulls = false): null old value records as ''",
    $passes,
    $failures
);

echo "\n========================================\n";
echo "AuditHelper Verification Summary:\n";
echo "Passes: " . count($passes) . "\n";
echo "Failures: " . count($failures) . "\n";
echo "========================================\n";

if (!empty($failures)) {
    echo "FAILED: Some tests failed.\n";
    exit(1);
}

echo "SUCCESS: All AuditHelper Verification Tests PASSED!\n";
exit(0);
