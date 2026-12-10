<?php

declare(strict_types=1);

namespace App\Models;

use App\Db;
use RuntimeException;

/**
 * Stockpile Model
 * Manages physical storage locations (e.g. 511 Days Rd storage, 1719 Bath donors, van stockpiles).
 */
class Stockpile
{
    public static function findAll(): array
    {
        $sql = "SELECT sp.*,
                       b.name AS building_name,
                       (SELECT COUNT(DISTINCT ps.part_id) FROM part_stockpile ps WHERE ps.stockpile_id = sp.id AND ps.quantity > 0) AS distinct_parts_count,
                       (SELECT COALESCE(SUM(ps.quantity), 0) FROM part_stockpile ps WHERE ps.stockpile_id = sp.id) AS total_units_count
                FROM stockpile sp
                LEFT JOIN building b ON sp.building_id = b.id
                ORDER BY sp.name ASC";

        return self::attachLastCheckedAt(Db::fetchAll($sql));
    }

    public static function findById(int $id): ?array
    {
        $sql = "SELECT sp.*,
                       b.name AS building_name
                FROM stockpile sp
                LEFT JOIN building b ON sp.building_id = b.id
                WHERE sp.id = ?
                LIMIT 1";

        $row = Db::fetchOne($sql, [$id]);
        if ($row === null) {
            return null;
        }
        return self::attachLastCheckedAt([$row])[0];
    }

    /**
     * Compute derived last_checked_at (never stored on stockpile row) from:
     * 1) MAX(part_stockpile.updated_at)
     * 2) MAX(correction.created_at) for entity_type = 'part_stockpile'
     * 3) MAX(appliance_movement.movement_date) where stockpile is source or destination
     */
    private static function attachLastCheckedAt(array $rows): array
    {
        if (empty($rows)) {
            return $rows;
        }

        $ids = array_values(array_unique(array_map(static fn(array $r): int => (int) $r['id'], $rows)));
        $placeholders = implode(', ', array_fill(0, count($ids), '?'));
        $latestById = array_fill_keys($ids, null);

        $consider = static function (int $sid, mixed $ts) use (&$latestById): void {
            if ($ts === null || $ts === '') {
                return;
            }
            $s = (string) $ts;
            if (!isset($latestById[$sid]) || $s > $latestById[$sid]) {
                $latestById[$sid] = $s;
            }
        };

        foreach (Db::fetchAll("SELECT stockpile_id, MAX(updated_at) AS ts FROM part_stockpile WHERE stockpile_id IN ({$placeholders}) GROUP BY stockpile_id", $ids) as $r) {
            $consider((int) $r['stockpile_id'], $r['ts'] ?? null);
        }

        foreach (Db::fetchAll("SELECT ps.stockpile_id, MAX(c.created_at) AS ts FROM correction c INNER JOIN part_stockpile ps ON ps.id = c.entity_id WHERE c.entity_type = 'part_stockpile' AND ps.stockpile_id IN ({$placeholders}) GROUP BY ps.stockpile_id", $ids) as $r) {
            $consider((int) $r['stockpile_id'], $r['ts'] ?? null);
        }

        foreach (Db::fetchAll("SELECT from_stockpile_id AS sid, MAX(movement_date) AS ts FROM appliance_movement WHERE from_stockpile_id IN ({$placeholders}) GROUP BY from_stockpile_id", $ids) as $r) {
            $consider((int) $r['sid'], $r['ts'] ?? null);
        }

        foreach (Db::fetchAll("SELECT to_stockpile_id AS sid, MAX(movement_date) AS ts FROM appliance_movement WHERE to_stockpile_id IN ({$placeholders}) GROUP BY to_stockpile_id", $ids) as $r) {
            $consider((int) $r['sid'], $r['ts'] ?? null);
        }

        foreach ($rows as &$row) {
            $row['last_checked_at'] = $latestById[(int) $row['id']] ?? null;
        }
        unset($row);

        return $rows;
    }

    public static function create(array $data): array
    {
        $name = trim((string) ($data['name'] ?? ''));
        $location = trim((string) ($data['location'] ?? ''));

        if ($name === '' || $location === '') {
            throw new RuntimeException('Stockpile name and location are required');
        }

        $buildingId = !empty($data['building_id']) ? (int) $data['building_id'] : null;
        $notes = $data['notes'] ?? null;

        Db::execute(
            'INSERT INTO stockpile (name, location, building_id, notes, created_at, updated_at)
             VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)',
            [$name, $location, $buildingId, $notes]
        );
        $id = (int) Db::lastInsertId();

        return self::findById($id) ?? [];
    }

    /**
     * Get all parts allocated to this stockpile with part details and location-specific thresholds.
     */
    public static function getParts(int $stockpileId): array
    {
        $sql = "SELECT ps.id AS allocation_id,
                       ps.stockpile_id,
                       ps.part_id,
                       ps.quantity,
                       ps.minimum,
                       ps.status,
                       ps.location_notes,
                       ps.updated_at AS allocation_updated_at,
                       p.name AS part_name,
                       p.part_number,
                       p.category,
                       p.description,
                       p.unit_cost,
                       p.quantity_on_hand AS total_quantity_on_hand,
                       p.reorder_point,
                       p.compatible_models,
                       sp.name AS stockpile_name,
                       sp.location AS stockpile_location,
                       sp.building_id
                FROM part_stockpile ps
                JOIN part p ON ps.part_id = p.id
                JOIN stockpile sp ON ps.stockpile_id = sp.id
                WHERE ps.stockpile_id = ?" . (Part::hasArchivedColumn() ? " AND COALESCE(p.is_archived, 0) = 0" : "") . "
                ORDER BY p.name ASC";

        $rows = Db::fetchAll($sql, [$stockpileId]);

        foreach ($rows as &$row) {
            $row['allocation_id'] = (int) $row['allocation_id'];
            $row['stockpile_id'] = (int) $row['stockpile_id'];
            $row['part_id'] = (int) $row['part_id'];
            $row['quantity'] = (int) ($row['quantity'] ?? 0);
            $row['minimum'] = (int) ($row['minimum'] ?? 1);
            $row['unit_cost'] = isset($row['unit_cost']) ? (float) $row['unit_cost'] : null;
            $row['total_quantity_on_hand'] = (int) ($row['total_quantity_on_hand'] ?? 0);
            $row['reorder_point'] = (int) ($row['reorder_point'] ?? 1);
            $row['is_below_minimum'] = ($row['status'] !== 'placeholder' && $row['quantity'] < $row['minimum']);

            if (!empty($row['compatible_models']) && is_string($row['compatible_models'])) {
                $decoded = json_decode($row['compatible_models'], true);
                $row['compatible_models'] = is_array($decoded) ? $decoded : [];
            } else {
                $row['compatible_models'] = [];
            }
        }

        return $rows;
    }

    /**
     * Get stored appliances at a specific stockpile.
     */
    public static function getAppliances(int $stockpileId): array
    {
        $sql = "SELECT a.*,
                       sp.name AS stockpile_name,
                       sp.location AS stockpile_location
                FROM appliance a
                LEFT JOIN stockpile sp ON a.stockpile_id = sp.id
                WHERE a.stockpile_id = ?
                ORDER BY a.id ASC";

        $rows = Db::fetchAll($sql, [$stockpileId]);

        foreach ($rows as &$row) {
            $row['id'] = (int) $row['id'];
            $row['stockpile_id'] = $row['stockpile_id'] !== null ? (int) $row['stockpile_id'] : null;
            $row['building_id'] = $row['building_id'] !== null ? (int) $row['building_id'] : null;
            $row['unit_id'] = $row['unit_id'] !== null ? (int) $row['unit_id'] : null;
        }

        return $rows;
    }

    /**
     * Create/register a new stored appliance at a specific stockpile.
     * Writes 1 movement history entry (disposition: 'stored', moved_by: user name or Tech).
     * Writes 1 append-only correction row.
     */
    public static function createStoredAppliance(int $stockpileId, array $data, ?int $userId = null, ?string $userName = null): array
    {
        $stockpile = self::findById($stockpileId);
        if (!$stockpile) {
            throw new \RuntimeException("Stockpile #{$stockpileId} not found");
        }

        $type = trim((string) ($data['type'] ?? ''));
        if ($type === '') {
            throw new \InvalidArgumentException("Appliance type/label is required");
        }

        $name = trim((string) ($data['name'] ?? ''));
        if ($name === '') {
            $name = $type;
        }

        $brand = trim((string) ($data['brand'] ?? ''));
        if ($brand === '') {
            $brand = 'Unknown';
        }

        $model = isset($data['model_number']) && trim((string) $data['model_number']) !== '' ? trim((string) $data['model_number']) : null;
        $serial = isset($data['serial_number']) && trim((string) $data['serial_number']) !== '' ? trim((string) $data['serial_number']) : null;

        $validStatuses = ['stored', 'donor', 'operational', 'needs_service'];
        $status = trim((string) ($data['status'] ?? 'stored'));
        if (!in_array($status, $validStatuses, true)) {
            $status = 'stored';
        }

        $notes = trim((string) ($data['notes'] ?? ''));
        $buildingId = $stockpile['building_id'] !== null ? (int) $stockpile['building_id'] : null;
        $locationStr = $stockpile['location'] ?? $stockpile['name'];
        $propertyId = $buildingId !== null ? "property-{$buildingId}" : "stockpile-{$stockpileId}";
        $movedBy = $userName && trim($userName) !== '' ? trim($userName) : 'Tech';
        $now = gmdate('Y-m-d H:i:s');

        $pdo = Db::get();
        $mustCommit = false;
        if (!$pdo->inTransaction()) {
            $pdo->beginTransaction();
            $mustCommit = true;
        }

        try {
            // 1. Insert appliance row
            Db::execute(
                "INSERT INTO appliance (stockpile_id, property_id, building_id, unit_id, name, type, brand, model_number, serial_number, location, status, notes, created_at, updated_at)
                 VALUES (?, ?, ?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                [$stockpileId, $propertyId, $buildingId, $name, $type, $brand, $model, $serial, $locationStr, $status, $notes, $now, $now]
            );
            $newAppId = (int) Db::lastInsertId();

            // 2. Record initial movement audit row
            $movementNote = $notes !== '' ? "Registered in storage: {$notes}" : "Registered in storage at {$stockpile['name']}";
            Db::execute(
                "INSERT INTO appliance_movement (appliance_id, from_stockpile_id, from_unit_id, to_stockpile_id, to_unit_id, disposition, movement_date, moved_by, notes, created_at)
                 VALUES (?, NULL, NULL, ?, NULL, 'stored', ?, ?, ?, ?)",
                [$newAppId, $stockpileId, $now, $movedBy, $movementNote, $now]
            );
            $movementId = (int) Db::lastInsertId();

            // 3. Append-only correction audit record
            \App\Models\Correction::record(
                'appliance',
                $newAppId,
                'status',
                null,
                $status,
                $userId,
                "Appliance registered in storage at {$stockpile['name']}"
            );

            if ($mustCommit) {
                $pdo->commit();
            }

            return [
                'id' => $newAppId,
                'stockpile_id' => $stockpileId,
                'name' => $name,
                'type' => $type,
                'brand' => $brand,
                'model_number' => $model,
                'serial_number' => $serial,
                'location' => $locationStr,
                'status' => $status,
                'notes' => $notes,
                'movement_id' => $movementId,
                'created_at' => $now,
            ];
        } catch (\Throwable $e) {
            if ($mustCommit && $pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $e;
        }
    }

    /**
     * Record an appliance movement and update appliance location/status.
     */
    public static function moveAppliance(int $applianceId, array $data, ?int $userId = null): array
    {
        $appliance = Db::fetchOne("SELECT * FROM appliance WHERE id = ?", [$applianceId]);
        if (!$appliance) {
            throw new \RuntimeException("Appliance #{$applianceId} not found");
        }

        $fromStockpileId = $appliance['stockpile_id'] !== null ? (int) $appliance['stockpile_id'] : null;
        $fromUnitId = $appliance['unit_id'] !== null ? (int) $appliance['unit_id'] : null;

        $toStockpileId = isset($data['to_stockpile_id']) && $data['to_stockpile_id'] !== '' ? (int) $data['to_stockpile_id'] : null;
        $toUnitId = isset($data['to_unit_id']) && $data['to_unit_id'] !== '' ? (int) $data['to_unit_id'] : null;
        $toBuildingId = isset($data['to_building_id']) && $data['to_building_id'] !== '' ? (int) $data['to_building_id'] : null;
        $disposition = trim((string) ($data['disposition'] ?? 'installed')); // 'stored', 'installed', 'staged', 'harvested', 'disposed'
        $movedBy = trim((string) ($data['moved_by'] ?? 'Tech'));
        $ticketId = isset($data['ticket_id']) && $data['ticket_id'] !== '' ? (int) $data['ticket_id'] : null;
        $notes = trim((string) ($data['notes'] ?? ''));
        $now = gmdate('Y-m-d H:i:s');
        $todayDate = gmdate('Y-m-d');

        // Parse & validate move date (backdating support)
        $movementDate = $now;
        $isBackdated = false;
        if (!empty($data['movement_date'])) {
            $rawDate = trim((string) $data['movement_date']);
            // Allow Y-m-d or Y-m-d H:i:s
            $dObj = \DateTimeImmutable::createFromFormat('Y-m-d', substr($rawDate, 0, 10));
            if (!$dObj) {
                throw new \RuntimeException("Invalid move date format: '{$rawDate}'. Expected YYYY-MM-DD.");
            }
            $inputDateStr = $dObj->format('Y-m-d');
            if ($inputDateStr > $todayDate) {
                throw new \RuntimeException("Future move date rejected: cannot record moves in the future ({$inputDateStr}).");
            }
            if ($inputDateStr < $todayDate) {
                $isBackdated = true;
            }
            // If only date was passed, append midday/current time or keep date string
            if (strlen($rawDate) === 10) {
                $movementDate = $inputDateStr . ' ' . gmdate('H:i:s');
            } else {
                $movementDate = $rawDate;
            }
        }

        // Execute inside transaction if not already in one
        $pdo = Db::get();
        $mustCommit = false;
        if (!$pdo->inTransaction()) {
            $pdo->beginTransaction();
            $mustCommit = true;
        }

        try {
            // 1. Insert movement record
            Db::execute(
                "INSERT INTO appliance_movement (appliance_id, from_stockpile_id, from_unit_id, to_stockpile_id, to_unit_id, disposition, movement_date, ticket_id, moved_by, notes, created_at)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                [$applianceId, $fromStockpileId, $fromUnitId, $toStockpileId, $toUnitId, $disposition, $movementDate, $ticketId, $movedBy, $notes, $now]
            );
            $movementId = (int) Db::lastInsertId();

            // 2. Update appliance record
            if ($disposition === 'installed' && $toUnitId) {
                // If installing into a unit, look up building_id from unit if not provided
                if (!$toBuildingId) {
                    $uRow = Db::fetchOne("SELECT building_id FROM unit WHERE id = ?", [$toUnitId]);
                    $toBuildingId = $uRow ? (int) $uRow['building_id'] : $appliance['building_id'];
                }
                Db::execute(
                    "UPDATE appliance
                     SET stockpile_id = NULL, unit_id = ?, building_id = ?, status = 'operational', location = ?, updated_at = ?
                     WHERE id = ?",
                    [$toUnitId, $toBuildingId, "Unit {$toUnitId}", $now, $applianceId]
                );
            } elseif ($disposition === 'staged' && $toUnitId) {
                // Staged at unit (placed at unit, NOT installed)
                if (!$toBuildingId) {
                    $uRow = Db::fetchOne("SELECT building_id FROM unit WHERE id = ?", [$toUnitId]);
                    $toBuildingId = $uRow ? (int) $uRow['building_id'] : $appliance['building_id'];
                }
                Db::execute(
                    "UPDATE appliance
                     SET stockpile_id = NULL, unit_id = ?, building_id = ?, status = 'staged', location = ?, updated_at = ?
                     WHERE id = ?",
                    [$toUnitId, $toBuildingId, "Staged at Unit {$toUnitId}", $now, $applianceId]
                );
            } elseif ($disposition === 'stored') {
                Db::execute(
                    "UPDATE appliance
                     SET stockpile_id = ?, unit_id = NULL, status = 'stored', location = 'Stockpile', updated_at = ?
                     WHERE id = ?",
                    [$toStockpileId, $now, $applianceId]
                );
            } elseif ($disposition === 'harvested') {
                Db::execute(
                    "UPDATE appliance
                     SET status = 'donor', updated_at = ?
                     WHERE id = ?",
                    [$now, $applianceId]
                );
            } elseif ($disposition === 'disposed') {
                Db::execute(
                    "UPDATE appliance
                     SET stockpile_id = NULL, unit_id = NULL, status = 'disposed', location = 'Disposed', updated_at = ?
                     WHERE id = ?",
                    [$now, $applianceId]
                );
            }

            // 3. Append-only correction audit
            $moveDateDisplay = substr($movementDate, 0, 10);
            $loggedDateDisplay = substr($now, 0, 10);
            $dateNote = $isBackdated
                ? " (actual move date: {$moveDateDisplay}, logged: {$loggedDateDisplay})"
                : "";

            $targetDesc = $toStockpileId ? "Stockpile #{$toStockpileId}" : ($toUnitId ? ($disposition === 'staged' ? "Staged at Unit #{$toUnitId}" : "Unit #{$toUnitId}") : $disposition);
            $sourceDesc = $fromStockpileId ? "Stockpile #{$fromStockpileId}" : ($fromUnitId ? "Unit #{$fromUnitId}" : 'Unknown');

            \App\Models\Correction::record(
                'appliance',
                $applianceId,
                'location',
                $sourceDesc,
                $targetDesc,
                $userId,
                "Appliance movement ({$disposition}){$dateNote}: {$notes}"
            );

            if ($mustCommit) {
                $pdo->commit();
            }

            return [
                'movement_id' => $movementId,
                'appliance_id' => $applianceId,
                'disposition' => $disposition,
                'from_stockpile_id' => $fromStockpileId,
                'to_stockpile_id' => $toStockpileId,
                'to_unit_id' => $toUnitId,
                'movement_date' => $movementDate,
                'is_backdated' => $isBackdated,
            ];
        } catch (\Throwable $e) {
            if ($mustCommit && $pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $e;
        }
    }

    /**
     * Get movements history for an appliance.
     */
    public static function getApplianceMovements(int $applianceId): array
    {
        $sql = "SELECT am.*,
                       sp_from.name AS from_stockpile_name,
                       sp_to.name AS to_stockpile_name,
                       u_from.unit_number AS from_unit_number,
                       b_from.name AS from_building_name,
                       u_to.unit_number AS to_unit_number,
                       b_to.name AS to_building_name
                FROM appliance_movement am
                LEFT JOIN stockpile sp_from ON am.from_stockpile_id = sp_from.id
                LEFT JOIN stockpile sp_to ON am.to_stockpile_id = sp_to.id
                LEFT JOIN unit u_from ON am.from_unit_id = u_from.id
                LEFT JOIN building b_from ON u_from.building_id = b_from.id
                LEFT JOIN unit u_to ON am.to_unit_id = u_to.id
                LEFT JOIN building b_to ON u_to.building_id = b_to.id
                WHERE am.appliance_id = ?
                ORDER BY am.id DESC";

        return Db::fetchAll($sql, [$applianceId]);
    }

    /**
     * Record an inventory count audit for a stockpile.
     * Takes an array of row counts: [ ['allocation_id' => int, 'counted_quantity' => int, 'notes' => string], ... ]
     * Updates quantities and transitions 'placeholder' -> 'available' ONLY for counted rows.
     * Writes append-only correction rows for each changed allocation.
     */
    public static function recordCountAudit(int $stockpileId, array $counts, ?int $userId = null, ?string $userName = null): array
    {
        $stockpile = self::findById($stockpileId);
        if (!$stockpile) {
            throw new \RuntimeException("Stockpile #{$stockpileId} not found");
        }

        $pdo = Db::get();
        $mustCommit = false;
        if (!$pdo->inTransaction()) {
            $pdo->beginTransaction();
            $mustCommit = true;
        }

        $now = gmdate('Y-m-d H:i:s');
        $sessionId = 'audit_' . date('Ymd_His') . '_' . bin2hex(random_bytes(3));
        $techName = $userName ?: ($userId ? "User #{$userId}" : 'Tech');
        $updatedRows = [];

        try {
            foreach ($counts as $entry) {
                $allocId = (int) ($entry['allocation_id'] ?? 0);
                if ($allocId <= 0) {
                    continue;
                }

                // If counted_quantity is not set or null, row is kept uncounted / TBD
                if (!isset($entry['counted_quantity']) || $entry['counted_quantity'] === '' || $entry['counted_quantity'] === null) {
                    continue;
                }

                $countedQty = (int) $entry['counted_quantity'];
                if ($countedQty < 0) {
                    throw new \InvalidArgumentException("Counted quantity cannot be negative (allocation #{$allocId})");
                }

                // Fetch current allocation row
                $alloc = Db::fetchOne(
                    "SELECT ps.*, p.name AS part_name, p.quantity_on_hand AS total_part_qoh
                     FROM part_stockpile ps
                     JOIN part p ON ps.part_id = p.id
                     WHERE ps.id = ? AND ps.stockpile_id = ?",
                    [$allocId, $stockpileId]
                );

                if (!$alloc) {
                    throw new \RuntimeException("Allocation #{$allocId} does not belong to stockpile #{$stockpileId}");
                }

                $oldQty = (int) $alloc['quantity'];
                $oldStatus = (string) $alloc['status'];
                $wasPlaceholder = ($oldStatus === 'placeholder');
                $partId = (int) $alloc['part_id'];
                $rowNote = trim((string) ($entry['notes'] ?? ''));

                // Calculate delta for total part quantity_on_hand
                $qtyDelta = $countedQty - $oldQty;

                // 1. Update part_stockpile: set quantity and transition placeholder -> available
                Db::execute(
                    "UPDATE part_stockpile
                     SET quantity = ?, status = 'available', updated_at = ?
                     WHERE id = ?",
                    [$countedQty, $now, $allocId]
                );

                // 2. Adjust total catalog part quantity_on_hand by the delta if needed
                if ($qtyDelta !== 0 || $wasPlaceholder) {
                    // Recompute total part quantity_on_hand as sum of all allocations for this part
                    $sumRow = Db::fetchOne(
                        "SELECT COALESCE(SUM(quantity), 0) AS total_sum FROM part_stockpile WHERE part_id = ?",
                        [$partId]
                    );
                    $newTotalQoh = (int) ($sumRow['total_sum'] ?? 0);
                    Db::execute(
                        "UPDATE part SET quantity_on_hand = ?, updated_at = ? WHERE id = ?",
                        [$newTotalQoh, $now, $partId]
                    );
                }

                // 3. Record append-only correction audit
                $oldDisp = $wasPlaceholder ? "TBD (placeholder)" : (string) $oldQty;
                $newDisp = (string) $countedQty;
                $reasonStr = "[Session {$sessionId}] Verified physical inventory count by {$techName}: {$oldDisp} -> {$newDisp}";
                if ($rowNote !== '') {
                    $reasonStr .= ". Note: {$rowNote}";
                }

                \App\Models\Correction::record(
                    'part_stockpile',
                    $allocId,
                    'quantity',
                    $oldDisp,
                    $newDisp,
                    $userId,
                    $reasonStr
                );

                $updatedRows[] = [
                    'allocation_id' => $allocId,
                    'part_id' => $partId,
                    'part_name' => $alloc['part_name'],
                    'old_quantity' => $oldDisp,
                    'new_quantity' => $countedQty,
                    'was_placeholder' => $wasPlaceholder,
                    'notes' => $rowNote,
                ];
            }

            if ($mustCommit) {
                $pdo->commit();
            }

            return [
                'session_id' => $sessionId,
                'stockpile_id' => $stockpileId,
                'counted_at' => $now,
                'counted_by' => $techName,
                'updated_count' => count($updatedRows),
                'updated_rows' => $updatedRows,
            ];
        } catch (\Throwable $e) {
            if ($mustCommit && $pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $e;
        }
    }

    /**
     * Get count history for allocations at a stockpile or for a specific allocation.
     */
    public static function getAuditHistory(int $stockpileId, ?int $allocationId = null): array
    {
        if ($allocationId !== null && $allocationId > 0) {
            return \App\Models\Correction::getForEntity('part_stockpile', $allocationId);
        }

        // Return all corrections for part_stockpile allocations belonging to this stockpile
        $sql = "SELECT c.*,
                       ps.part_id,
                       p.name AS part_name,
                       p.part_number,
                       u.name AS changed_by_name
                FROM correction c
                JOIN part_stockpile ps ON c.entity_id = ps.id AND c.entity_type = 'part_stockpile'
                JOIN part p ON ps.part_id = p.id
                LEFT JOIN users u ON c.changed_by_user_id = u.id
                WHERE ps.stockpile_id = ?
                ORDER BY c.created_at DESC, c.id DESC";

        try {
            return Db::fetchAll($sql, [$stockpileId]);
        } catch (\Throwable) {
            // Fallback without user join if users table missing
            $sqlFallback = "SELECT c.*,
                                   ps.part_id,
                                   p.name AS part_name,
                                   p.part_number
                            FROM correction c
                            JOIN part_stockpile ps ON c.entity_id = ps.id AND c.entity_type = 'part_stockpile'
                            JOIN part p ON ps.part_id = p.id
                            WHERE ps.stockpile_id = ?
                            ORDER BY c.created_at DESC, c.id DESC";
            return Db::fetchAll($sqlFallback, [$stockpileId]);
        }
    }
}
