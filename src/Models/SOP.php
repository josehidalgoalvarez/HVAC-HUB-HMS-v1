<?php

declare(strict_types=1);

namespace App\Models;

use App\Db;
use InvalidArgumentException;
use RuntimeException;

/**
 * SOP Model
 * Manages procedure definitions (reference data) and timed checklist runs (insert-only).
 */
class SOP
{
    /**
     * Get all SOPs with their steps.
     *
     * @param array{q?: string, category?: string} $filters
     * @return array<int, array<string, mixed>>
     */
    public static function findAll(array $filters = []): array
    {
        $where = [];
        $params = [];

        if (!empty($filters['category'])) {
            $where[] = 'category = ?';
            $params[] = (string) $filters['category'];
        }

        if (!empty($filters['q'])) {
            $term = '%' . mb_strtolower((string) $filters['q']) . '%';
            $where[] = '(LOWER(title) LIKE ? OR LOWER(category) LIKE ? OR LOWER(id) LIKE ?)';
            $params[] = $term;
            $params[] = $term;
            $params[] = $term;
        }

        $sql = 'SELECT * FROM `sop` ';
        if (!empty($where)) {
            $sql .= 'WHERE ' . implode(' AND ', $where) . ' ';
        }
        $sql .= 'ORDER BY category ASC, title ASC';

        $rows = Db::fetchAll($sql, $params);
        $sops = [];
        foreach ($rows as $row) {
            $sops[] = self::hydrateSop($row);
        }
        return $sops;
    }

    /**
     * Find SOP by ID with steps.
     *
     * @return array<string, mixed>|null
     */
    public static function findById(string $id): ?array
    {
        $row = Db::fetchOne('SELECT * FROM `sop` WHERE id = ?', [$id]);
        if (!$row) {
            return null;
        }
        return self::hydrateSop($row);
    }

    /**
     * Hydrate SOP row and fetch steps.
     *
     * @param array<string, mixed> $row
     * @return array<string, mixed>
     */
    private static function hydrateSop(array $row): array
    {
        $stepRows = Db::fetchAll(
            'SELECT * FROM `sop_step` WHERE sop_id = ? ORDER BY position ASC',
            [$row['id']]
        );

        $steps = [];
        foreach ($stepRows as $s) {
            $steps[] = [
                'id' => (int) $s['id'],
                'sop_id' => $s['sop_id'],
                'position' => (int) $s['position'],
                'instruction' => $s['instruction'],
                'est_minutes' => $s['est_minutes'] !== null ? (int) $s['est_minutes'] : null,
                'phase' => $s['phase'] ?? null,
                'todo_verify' => (int) $s['todo_verify'],
            ];
        }

        return [
            'id' => $row['id'],
            'title' => $row['title'],
            'category' => $row['category'],
            'version' => (int) $row['version'],
            'required_tools' => json_decode((string) ($row['required_tools'] ?? '[]'), true) ?: [],
            'required_parts' => json_decode((string) ($row['required_parts'] ?? '[]'), true) ?: [],
            'access_requirements' => json_decode((string) ($row['access_requirements'] ?? '[]'), true) ?: [],
            'compliance_gates' => json_decode((string) ($row['compliance_gates'] ?? '[]'), true) ?: [],
            'weather_exposure' => $row['weather_exposure'] ?? null,
            'two_person' => $row['two_person'] !== null ? (bool) $row['two_person'] : null,
            'todo_verify' => (int) $row['todo_verify'],
            'source_note' => $row['source_note'] ?? null,
            'created_at' => $row['created_at'] ?? null,
            'steps' => $steps,
        ];
    }

    /**
     * Create an insert-only run record and per-step records.
     * Also appends sop_run_completed event to ticket timeline if ticket_id is provided.
     *
     * @param array<string, mixed> $data
     * @return array<string, mixed>
     */
    public static function createRun(array $data): array
    {
        $sopId = trim((string) ($data['sop_id'] ?? ''));
        if ($sopId === '') {
            throw new InvalidArgumentException('sop_id is required');
        }

        $sop = self::findById($sopId);
        if (!$sop) {
            throw new RuntimeException("SOP not found: {$sopId}");
        }

        $technician = trim((string) ($data['technician'] ?? 'Jose (Tech)'));
        if ($technician === '') {
            $technician = 'Jose (Tech)';
        }

        $ticketId = !empty($data['ticket_id']) ? (int) $data['ticket_id'] : null;
        $startedAt = !empty($data['started_at']) ? (string) $data['started_at'] : date('Y-m-d H:i:s');
        $finishedAt = !empty($data['finished_at']) ? (string) $data['finished_at'] : date('Y-m-d H:i:s');
        $totalSeconds = isset($data['total_seconds']) ? (int) $data['total_seconds'] : 0;
        $notes = !empty($data['notes']) ? (string) $data['notes'] : null;
        $acknowledgedGates = isset($data['acknowledged_gates']) && is_array($data['acknowledged_gates'])
            ? $data['acknowledged_gates']
            : [];
        $weatherWarnings = isset($data['weather_warnings']) && is_array($data['weather_warnings'])
            ? $data['weather_warnings']
            : [];

        $now = gmdate('Y-m-d H:i:s');

        // Insert run
        $sqlRun = 'INSERT INTO `sop_run` '
            . '(`sop_id`, `sop_version`, `sop_title`, `ticket_id`, `technician`, `started_at`, `finished_at`, `total_seconds`, `notes`, `acknowledged_gates`, `weather_warnings`, `created_at`) '
            . 'VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)';

        Db::execute($sqlRun, [
            $sop['id'],
            $sop['version'],
            $sop['title'],
            $ticketId,
            $technician,
            $startedAt,
            $finishedAt,
            $totalSeconds,
            $notes,
            json_encode($acknowledgedGates),
            json_encode($weatherWarnings),
            $now,
        ]);

        $runId = (int) Db::lastInsertId();

        // Insert run steps
        $steps = isset($data['steps']) && is_array($data['steps']) ? $data['steps'] : [];
        $savedSteps = [];

        foreach ($steps as $s) {
            $pos = (int) ($s['position'] ?? 1);
            $instruction = (string) ($s['instruction'] ?? '');
            $stepStartedAt = (string) ($s['started_at'] ?? $startedAt);
            $stepCompletedAt = (string) ($s['completed_at'] ?? $finishedAt);
            $durSeconds = (int) ($s['duration_seconds'] ?? 0);
            $stepNote = !empty($s['note']) ? (string) $s['note'] : null;
            $deviation = !empty($s['deviation']) ? 1 : 0;

            $sqlStep = 'INSERT INTO `sop_run_step` '
                . '(`run_id`, `position`, `instruction`, `started_at`, `completed_at`, `duration_seconds`, `note`, `deviation`) '
                . 'VALUES (?, ?, ?, ?, ?, ?, ?, ?)';

            Db::execute($sqlStep, [
                $runId,
                $pos,
                $instruction,
                $stepStartedAt,
                $stepCompletedAt,
                $durSeconds,
                $stepNote,
                $deviation,
            ]);

            $stepId = (int) Db::lastInsertId();
            $savedSteps[] = [
                'id' => $stepId,
                'run_id' => $runId,
                'position' => $pos,
                'instruction' => $instruction,
                'started_at' => $stepStartedAt,
                'completed_at' => $stepCompletedAt,
                'duration_seconds' => $durSeconds,
                'note' => $stepNote,
                'deviation' => (bool) $deviation,
            ];
        }

        // If ticket_id is present, append timeline event
        if ($ticketId !== null) {
            $mins = ceil($totalSeconds / 60);
            $deviationsCount = count(array_filter($savedSteps, fn($s) => $s['deviation']));
            $timelineNote = "Completed timed SOP: {$sop['title']} ({$mins} min" . ($mins === 1 ? '' : 's') . ")";
            if ($deviationsCount > 0) {
                $timelineNote .= " with {$deviationsCount} deviation" . ($deviationsCount === 1 ? '' : 's') . '.';
            } else {
                $timelineNote .= '.';
            }
            if ($notes) {
                $timelineNote .= ' Note: ' . $notes;
            }

            TicketTimeline::append(
                $ticketId,
                TicketTimeline::EVENT_SOP_RUN_COMPLETED,
                $technician,
                $timelineNote,
                [
                    'run_id' => $runId,
                    'sop_id' => $sop['id'],
                    'sop_title' => $sop['title'],
                    'total_seconds' => $totalSeconds,
                    'duration_minutes' => $mins,
                    'steps_count' => count($savedSteps),
                    'deviations_count' => $deviationsCount,
                    'acknowledged_gates' => $acknowledgedGates,
                    'weather_warnings' => $weatherWarnings,
                ]
            );
        }

        return [
            'id' => $runId,
            'sop_id' => $sop['id'],
            'sop_version' => $sop['version'],
            'sop_title' => $sop['title'],
            'ticket_id' => $ticketId,
            'technician' => $technician,
            'started_at' => $startedAt,
            'finished_at' => $finishedAt,
            'total_seconds' => $totalSeconds,
            'notes' => $notes,
            'acknowledged_gates' => $acknowledgedGates,
            'weather_warnings' => $weatherWarnings,
            'steps' => $savedSteps,
            'created_at' => date('Y-m-d H:i:s'),
        ];
    }

    /**
     * Get runs, optionally filtered by ticket_id or sop_id.
     *
     * @return array<int, array<string, mixed>>
     */
    public static function getRuns(?int $ticketId = null, ?string $sopId = null): array
    {
        $params = [];
        $where = [];

        if ($ticketId !== null) {
            $where[] = 'ticket_id = ?';
            $params[] = $ticketId;
        }
        if ($sopId !== null && $sopId !== '') {
            $where[] = 'sop_id = ?';
            $params[] = $sopId;
        }

        $sql = 'SELECT * FROM `sop_run` ';
        if (!empty($where)) {
            $sql .= 'WHERE ' . implode(' AND ', $where) . ' ';
        }
        $sql .= 'ORDER BY id DESC';

        $rows = Db::fetchAll($sql, $params);
        $runs = [];

        foreach ($rows as $r) {
            $stepRows = Db::fetchAll(
                'SELECT * FROM `sop_run_step` WHERE run_id = ? ORDER BY position ASC',
                [(int) $r['id']]
            );

            $steps = [];
            foreach ($stepRows as $s) {
                $steps[] = [
                    'id' => (int) $s['id'],
                    'run_id' => (int) $s['run_id'],
                    'position' => (int) $s['position'],
                    'instruction' => $s['instruction'],
                    'started_at' => $s['started_at'],
                    'completed_at' => $s['completed_at'],
                    'duration_seconds' => (int) $s['duration_seconds'],
                    'note' => $s['note'],
                    'deviation' => (bool) $s['deviation'],
                ];
            }

            $runs[] = [
                'id' => (int) $r['id'],
                'sop_id' => $r['sop_id'],
                'sop_version' => (int) $r['sop_version'],
                'sop_title' => $r['sop_title'],
                'ticket_id' => $r['ticket_id'] !== null ? (int) $r['ticket_id'] : null,
                'technician' => $r['technician'],
                'started_at' => $r['started_at'],
                'finished_at' => $r['finished_at'],
                'total_seconds' => (int) $r['total_seconds'],
                'notes' => $r['notes'],
                'acknowledged_gates' => json_decode((string) ($r['acknowledged_gates'] ?? '[]'), true) ?: [],
                'weather_warnings' => json_decode((string) ($r['weather_warnings'] ?? '[]'), true) ?: [],
                'created_at' => $r['created_at'],
                'steps' => $steps,
            ];
        }

        return $runs;
    }

    /**
     * Create a new SOP ONLY as a draft (forced version = 1, todo_verify = 1 on SOP and all steps).
     * Provenance is recorded in source_note; no Correction rows are written (SOP ids are text slugs).
     *
     * @param array<string, mixed> $data
     * @return array<string, mixed>
     */
    public static function createDraft(array $data): array
    {
        $sopId = isset($data['sop_id']) && is_string($data['sop_id']) ? trim($data['sop_id']) : '';
        if ($sopId === '' || !preg_match('/^sop-[a-z0-9-]+$/', $sopId)) {
            throw new InvalidArgumentException('Invalid sop_id: must match ^sop-[a-z0-9-]+$');
        }
        if (self::findById($sopId) !== null) {
            throw new InvalidArgumentException("SOP already exists: {$sopId}");
        }

        $title = isset($data['title']) && is_string($data['title']) ? trim($data['title']) : '';
        if ($title === '') {
            throw new InvalidArgumentException('Invalid title: must be a non-empty string');
        }

        $category = isset($data['category']) && is_string($data['category']) && trim($data['category']) !== ''
            ? trim($data['category'])
            : 'Unassigned [JOSE: confirm]';

        $stringList = static function (mixed $val, string $field): array {
            if ($val === null) {
                return [];
            }
            if (!is_array($val)) {
                throw new InvalidArgumentException("Invalid {$field}: must be an array of strings");
            }
            $out = [];
            foreach ($val as $idx => $item) {
                if (!is_string($item) || trim($item) === '') {
                    throw new InvalidArgumentException("Invalid {$field}[{$idx}]: must be a non-empty string");
                }
                $out[] = trim($item);
            }
            return $out;
        };

        $requiredTools = $stringList($data['required_tools'] ?? null, 'required_tools');
        $requiredParts = $stringList($data['required_parts'] ?? null, 'required_parts');
        $accessRequirements = $stringList($data['access_requirements'] ?? null, 'access_requirements');

        $complianceGates = [];
        if (isset($data['compliance_gates']) && $data['compliance_gates'] !== null) {
            if (!is_array($data['compliance_gates'])) {
                throw new InvalidArgumentException('Invalid compliance_gates: must be an array');
            }
            foreach ($data['compliance_gates'] as $idx => $gate) {
                if (!is_array($gate)
                    || !isset($gate['id']) || !is_string($gate['id']) || trim($gate['id']) === ''
                    || !isset($gate['label']) || !is_string($gate['label']) || trim($gate['label']) === ''
                ) {
                    throw new InvalidArgumentException("Invalid compliance_gates[{$idx}]: each gate requires non-empty string id and label");
                }
                $entry = [
                    'id' => trim($gate['id']),
                    'label' => trim($gate['label']),
                ];
                if (isset($gate['reference']) && is_string($gate['reference'])) {
                    $entry['reference'] = trim($gate['reference']);
                }
                if (isset($gate['requirement']) && is_string($gate['requirement'])) {
                    $entry['requirement'] = trim($gate['requirement']);
                }
                $complianceGates[] = $entry;
            }
        }

        $weatherExposure = null;
        if (array_key_exists('weather_exposure', $data) && $data['weather_exposure'] !== null) {
            $allowedWeather = ['indoor', 'exterior', 'exterior_ladder'];
            if (!is_string($data['weather_exposure']) || !in_array($data['weather_exposure'], $allowedWeather, true)) {
                throw new InvalidArgumentException('Invalid weather_exposure: must be indoor, exterior, exterior_ladder, or null');
            }
            $weatherExposure = $data['weather_exposure'];
        }

        $twoPerson = null;
        if (array_key_exists('two_person', $data) && $data['two_person'] !== null) {
            if (!is_int($data['two_person']) || !in_array($data['two_person'], [0, 1], true)) {
                throw new InvalidArgumentException('Invalid two_person: must be 0, 1, or null');
            }
            $twoPerson = $data['two_person'];
        }

        if (!isset($data['steps']) || !is_array($data['steps']) || count($data['steps']) === 0) {
            throw new InvalidArgumentException('Invalid steps: at least one step is required');
        }

        $sanitizedSteps = [];
        foreach (array_values($data['steps']) as $idx => $step) {
            if (!is_array($step) || !isset($step['instruction']) || !is_string($step['instruction']) || trim($step['instruction']) === '') {
                throw new InvalidArgumentException("Invalid steps[{$idx}].instruction: must be a non-empty string");
            }
            $estMinutes = null;
            if (array_key_exists('est_minutes', $step) && $step['est_minutes'] !== null) {
                if (!is_int($step['est_minutes']) || $step['est_minutes'] < 0) {
                    throw new InvalidArgumentException("Invalid steps[{$idx}].est_minutes: must be a non-negative integer or null");
                }
                $estMinutes = $step['est_minutes'];
            }
            $phase = null;
            if (array_key_exists('phase', $step) && $step['phase'] !== null) {
                if (!is_string($step['phase'])) {
                    throw new InvalidArgumentException("Invalid steps[{$idx}].phase: must be a string or null");
                }
                $phaseTrim = trim($step['phase']);
                $phase = $phaseTrim !== '' ? $phaseTrim : null;
            }
            $sanitizedSteps[] = [
                'position' => $idx + 1,
                'instruction' => trim($step['instruction']),
                'est_minutes' => $estMinutes,
                'phase' => $phase,
            ];
        }

        $technician = isset($data['technician']) && is_string($data['technician']) && trim($data['technician']) !== ''
            ? trim($data['technician'])
            : 'Jose (Tech)';

        $creationLine = '[' . gmdate('Y-m-d') . " — {$technician}] Draft created via MCP.";
        $callerNote = isset($data['source_note']) && is_string($data['source_note']) ? trim($data['source_note']) : '';
        $sourceNote = $callerNote !== '' ? "{$creationLine}\n\n{$callerNote}" : $creationLine;

        $pdo = Db::get();
        $mustCommit = false;
        if (!$pdo->inTransaction()) {
            $pdo->beginTransaction();
            $mustCommit = true;
        }

        try {
            Db::execute(
                'INSERT INTO `sop` (id, title, category, version, required_tools, required_parts, access_requirements, compliance_gates, weather_exposure, two_person, todo_verify, source_note)
                 VALUES (?, ?, ?, 1, ?, ?, ?, ?, ?, ?, 1, ?)',
                [
                    $sopId,
                    $title,
                    $category,
                    json_encode($requiredTools, JSON_UNESCAPED_SLASHES),
                    json_encode($requiredParts, JSON_UNESCAPED_SLASHES),
                    json_encode($accessRequirements, JSON_UNESCAPED_SLASHES),
                    json_encode($complianceGates, JSON_UNESCAPED_SLASHES),
                    $weatherExposure,
                    $twoPerson,
                    $sourceNote,
                ]
            );

            foreach ($sanitizedSteps as $st) {
                Db::execute(
                    'INSERT INTO `sop_step` (sop_id, position, instruction, est_minutes, phase, todo_verify)
                     VALUES (?, ?, ?, ?, ?, 1)',
                    [
                        $sopId,
                        $st['position'],
                        $st['instruction'],
                        $st['est_minutes'],
                        $st['phase'],
                    ]
                );
            }

            if ($mustCommit && $pdo->inTransaction()) {
                $pdo->commit();
            }
        } catch (Throwable $e) {
            if ($mustCommit && $pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $e;
        }

        return self::findById($sopId) ?? [];
    }

    /**
     * Append a dated entry to an existing SOP's source_note column only.
     *
     * @return array<string, mixed>
     */
    public static function appendNote(string $sopId, string $note, string $technician = 'Jose (Tech)'): array
    {
        $sopId = trim($sopId);
        if ($sopId === '') {
            throw new InvalidArgumentException('Missing or invalid required argument: sop_id');
        }
        $sop = self::findById($sopId);
        if (!$sop) {
            throw new InvalidArgumentException("Unknown sop_id: {$sopId}");
        }

        $noteTrim = trim($note);
        if ($noteTrim === '') {
            throw new InvalidArgumentException('Invalid note: must be a non-empty string');
        }
        if (mb_strlen($noteTrim) > 2000) {
            throw new InvalidArgumentException('Invalid note: must be at most 2000 characters');
        }

        $tech = trim($technician) !== '' ? trim($technician) : 'Jose (Tech)';
        $entry = '[' . gmdate('Y-m-d') . " — {$tech}] {$noteTrim}";

        $existing = isset($sop['source_note']) && is_string($sop['source_note']) ? trim($sop['source_note']) : '';
        $newSourceNote = $existing !== '' ? "{$existing}\n\n{$entry}" : $entry;

        Db::execute('UPDATE `sop` SET source_note = ? WHERE id = ?', [$newSourceNote, $sopId]);

        return self::findById($sopId) ?? [];
    }
}
