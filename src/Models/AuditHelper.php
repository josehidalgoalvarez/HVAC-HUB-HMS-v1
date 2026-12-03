<?php

declare(strict_types=1);

namespace App\Models;

final class AuditHelper
{
    /**
     * Diff $data against $current over $allowedFields and record one
     * Correction row per CHANGED field. Returns [$changed, $normalized]:
     * - $changed: field => normalized new value, ONLY fields whose
     *   value differs from the current value.
     * - $normalized: field => normalized new value, ALL fields present
     *   in $data (in $allowedFields order).
     *
     * Optional parameters:
     * - $normalize: fn(string $field, mixed $value): mixed applied to the NEW
     *   value before comparison (e.g. json_encode for JSON columns). A CURRENT
     *   value that is an array is normalized with json_encode(..., JSON_UNESCAPED_SLASHES).
     * - $reasonFor: fn(string $field): ?string providing a default reason per
     *   field when $reason is null (an explicit $reason always wins).
     * - $preserveNulls: when false (Family A: Part, Watch; SET from $normalized),
     *   compares and records (string)$old / (string)$new (null old records as '').
     *   When true (Family B: RunSheetBlock, Notice, Job, RunSheet; SET from $changed),
     *   preserves null as null in both comparison and Correction::record.
     */
    public static function diffAndRecord(
        string $entityType,
        int|string $entityId,
        array $current,
        array $data,
        array $allowedFields,
        ?int $userId,
        ?string $reason,
        ?callable $normalize = null,
        ?callable $reasonFor = null,
        bool $preserveNulls = false
    ): array {
        $changed = [];
        $normalized = [];

        foreach ($allowedFields as $field) {
            if (!array_key_exists($field, $data)) {
                continue;
            }

            $val = $data[$field];
            if ($normalize !== null) {
                $val = $normalize($field, $val);
            }

            $normalized[$field] = $val;

            $oldVal = $current[$field] ?? null;
            if (is_array($oldVal)) {
                $oldVal = json_encode($oldVal, JSON_UNESCAPED_SLASHES);
            }

            $effectiveReason = $reason ?? ($reasonFor !== null ? ($reasonFor)($field) : null);

            if ($preserveNulls) {
                $oldStr = $oldVal !== null ? (string) $oldVal : null;
                $newStr = $val !== null ? (string) $val : null;
                if ($oldStr !== $newStr) {
                    Correction::record($entityType, $entityId, $field, $oldStr, $newStr, $userId, $effectiveReason);
                    $changed[$field] = $val;
                }
            } elseif ((string) $oldVal !== (string) $val) {
                Correction::record($entityType, $entityId, $field, (string) $oldVal, (string) $val, $userId, $effectiveReason);
                $changed[$field] = $val;
            }
        }

        return [$changed, $normalized];
    }
}
