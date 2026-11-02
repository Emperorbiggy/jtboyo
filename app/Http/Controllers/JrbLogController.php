<?php

namespace App\Http\Controllers;

use App\Models\JrbLog;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * JRB Activity Log — every registration, resolve and verification call, and
 * any failed lookup, with JRB's response exactly as it arrived.
 */
class JrbLogController extends Controller
{
    public function index(Request $request): Response
    {
        $filters = $request->validate([
            'search' => 'nullable|string|max:100',
            'outcome' => 'nullable|in:ok,failed',
            'source' => 'nullable|in:console,api',
        ]);

        $logs = JrbLog::query()
            ->with(['user:id,name', 'authApp:id,app_name'])
            ->when($filters['search'] ?? null, function ($q, $search) {
                // Matches the action, or any value sent or received (a NIN, RC number, Tax ID…).
                $q->where(fn ($q) => $q
                    ->where('label', 'like', "%{$search}%")
                    ->orWhere('request', 'like', "%{$search}%")
                    ->orWhere('response', 'like', "%{$search}%"));
            })
            ->when(($filters['outcome'] ?? null) === 'ok', fn ($q) => $q->whereBetween('http_status', [200, 299])
                ->where('response', 'not like', '%"success":false%'))
            ->when(($filters['outcome'] ?? null) === 'failed', fn ($q) => $q->where(fn ($q) => $q
                ->whereNull('http_status')
                ->orWhere('http_status', '>=', 300)
                ->orWhere('response', 'like', '%"success":false%')))
            ->when(($filters['source'] ?? null) === 'api', fn ($q) => $q->whereNotNull('auth_app_id'))
            ->when(($filters['source'] ?? null) === 'console', fn ($q) => $q->whereNull('auth_app_id'))
            ->latest('id')
            ->paginate(25)
            ->withQueryString();

        return Inertia::render('JrbLogs/Index', [
            'logs' => $logs,
            'filters' => (object) $filters,
        ]);
    }
}
