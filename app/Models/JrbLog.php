<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Prunable;

/**
 * One call to the JRB API, with JRB's response exactly as received.
 * Rows older than 90 days are removed by `php artisan model:prune`.
 */
class JrbLog extends Model
{
    use Prunable;

    protected $fillable = [
        'label',
        'method',
        'endpoint',
        'request',
        'http_status',
        'response',
        'duration_ms',
        'error',
        'user_id',
        'auth_app_id',
        'ip',
    ];

    protected $casts = [
        'request' => 'array',
    ];

    public function user()
    {
        return $this->belongsTo(User::class);
    }

    public function authApp()
    {
        return $this->belongsTo(AuthApp::class);
    }

    public function prunable(): Builder
    {
        return static::where('created_at', '<', now()->subDays(90));
    }
}
