<?php

namespace App\Http\Middleware;

use App\Models\AuthApp;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Symfony\Component\HttpFoundation\Response;

class VerifyApiAccess
{
    /**
     * Each v1 API route mapped to the permission an AuthApp must hold.
     * Routes not listed here are not reachable through this middleware group.
     */
    protected const ROUTE_PERMISSIONS = [
        'v1/individual/lookup' => 'individual.lookup',
        'v1/individual/register' => 'individual.register',
        'v1/non-individual/lookup' => 'non_individual.lookup',
        'v1/non-individual/register' => 'non_individual.register',
        'v1/cooperative/resolve' => 'resolve',
        'v1/mda/resolve' => 'resolve',
        'v1/taxid/verify' => 'verify',
        'v1/verify-tin' => 'verify',
    ];

    public function handle(Request $request, Closure $next): Response
    {
        $authHeader = $request->header('Authorization');
        $requestIp = $request->ip();

        // Extract token from "Bearer XYZ..."
        if (!$authHeader || !preg_match('/Bearer\s+(.*)/i', $authHeader, $matches)) {
            return response()->json(['error' => 'Missing or invalid Authorization header.'], 401);
        }

        $token = trim($matches[1]);

        $authApp = AuthApp::where('token', $token)->where('status', 1)->first();

        if (!$authApp) {
            Log::channel('api')->warning('Auth failed - token not found or inactive', [
                'ip' => $requestIp,
                'token' => substr($token, 0, 6) . '…',
                'url' => $request->fullUrl(),
            ]);

            return response()->json(['error' => 'Invalid or inactive token.'], 401);
        }

        // IPs are saved from a comma-separated field, so allow for stray spaces.
        $whitelistedIps = array_map('trim', $authApp->whitelisted_ips ?? []);
        if (!in_array($requestIp, $whitelistedIps)) {
            Log::channel('api')->warning('Auth failed - IP not whitelisted', [
                'app_id' => $authApp->id,
                'app_name' => $authApp->app_name,
                'ip' => $requestIp,
            ]);

            return response()->json(['error' => 'Your IP address is not whitelisted.'], 403);
        }

        // Per-endpoint permission check.
        $path = $request->path();
        $requiredPermission = $this->permissionForPath($path);

        if ($requiredPermission !== null && !$authApp->hasPermission($requiredPermission)) {
            Log::channel('api')->warning('Auth failed - permission denied', [
                'app_id' => $authApp->id,
                'app_name' => $authApp->app_name,
                'ip' => $requestIp,
                'path' => $path,
                'required_permission' => $requiredPermission,
                'app_permissions' => $authApp->permissions,
            ]);

            return response()->json([
                'error' => 'This API key is not permitted to call ' . $path . '.',
                'required_permission' => $requiredPermission,
            ], 403);
        }

        $authApp->increment('request_count');
        $authApp->update(['last_accessed_at' => now()]);

        // Lets the JRB Activity Log name the partner app behind each call.
        $request->attributes->set('auth_app_id', $authApp->id);

        $response = $next($request);

        // One line per call, so each consultant's activity can be traced.
        // The photo is dropped: a base64 image would swamp the log.
        Log::channel('api')->info('API request', [
            'app_id' => $authApp->id,
            'app_name' => $authApp->app_name,
            'ip' => $requestIp,
            'method' => $request->method(),
            'path' => $request->path(),
            'payload' => $request->except('taxpayerPhoto'),
            'status' => $response->getStatusCode(),
        ]);

        return $response;
    }

    /**
     * Return the permission key required for a given API path, or null when
     * the path is not subject to per-endpoint gating.
     */
    protected function permissionForPath(string $path): ?string
    {
        // Reference lookups share one permission.
        if (str_starts_with($path, 'v1/lookups/')) {
            return 'lookups.view';
        }

        return self::ROUTE_PERMISSIONS[$path] ?? null;
    }
}
