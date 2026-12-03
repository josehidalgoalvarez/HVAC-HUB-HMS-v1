<?php

declare(strict_types=1);

namespace App\Controllers;

use App\Auth;
use Psr\Http\Message\ResponseInterface as Response;
use Psr\Http\Message\ServerRequestInterface as Request;

abstract class BaseController
{
    /**
     * Success envelope: {"data": $data, "error": null}.
     * Thin wrapper over Auth::jsonSuccess — the envelope
     * itself is unchanged, so every existing response keeps
     * its exact bytes.
     */
    protected function respond(mixed $data = null, int $status = 200): Response
    {
        return Auth::jsonSuccess($data, $status);
    }

    /**
     * Error envelope: {"data": null, "error": {"code": $code, "message": $message}}.
     * Thin wrapper over Auth::jsonError — codes, messages,
     * and statuses are passed through verbatim by callers.
     */
    protected function fail(string $code, string $message, int $status = 400): Response
    {
        return Auth::jsonError($code, $message, $status);
    }

    /**
     * Authenticated user id from the request attribute, or
     * null when absent. Uses the dominant call-site form
     * (isset + (int) cast). BuyListController does not use
     * it yet — later controller migrations will.
     */
    protected function userId(Request $request): ?int
    {
        $user = $request->getAttribute('user');

        return isset($user['id']) ? (int) $user['id'] : null;
    }
}
