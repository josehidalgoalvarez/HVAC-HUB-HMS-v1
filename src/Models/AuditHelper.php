<?php

declare(strict_types=1);

namespace App\Models;

final class AuditHelper
{
    /**
     * Diff $data against $current over $allowedFields and record one
     * Correction row per CHANGED field. Returns [$changed, $normalized]:
     * - $changed: field => normalized new value, ONLY fields whose
     *   string-cast value differs from the current value.
     * - $normalized: field => normalized new value, ALL fields present
     *   in $data (in $allowedFields order).
     * $normalize is an optional callable fn(string $field, mixed $value): mixed
     * applied to the NEW value before comparison (e.g. json_encode for JSON
     * columns). A CURRENT value that is an array is normalized the same way
     * the call sites do today (json_encode with JSON_UNESCAPED_SLASHES).
     * Comparison is (string)$old !== (string)$new and the Correction::record
     * call passes the string-cast values, EXACTLY as Part::update and
     * Watch::update do today (so a null old value records as '').
     * Correction::record itself also skips identical old/new.
     * The caller keeps its own UPDATE: Family A builds SET fragments from
     * $normalized (all present fields); Family B builds them from $changed
     * (only changed fields). Neither family changes behavior.
     */
    public static function diffAndRecord(
        string $entityType,
        int|string $entityId,
        array $current,
        array $data,
        array $allowedFields,
        ?int $userId,
        ?string $reason,
        ?callable $normalize = null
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

            if ((string) $oldVal !== (string) $val) {
                Correction::record($entityType, $entityId, $field, (string) $oldVal, (string) $val, $userId, $reason);
                $changed[$field] = $val;
            }
        }

        return [$changed, $normalized];
    }
}
