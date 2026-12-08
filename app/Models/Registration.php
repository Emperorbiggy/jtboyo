<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Registration extends Model
{
    protected $fillable = [
        'type',
        'tax_id',
        'status',
        'message',
        'source',
        'success',
        'error',
        'request_data',
        'response_data',
        'user_id',
        'auth_app_id',
        'ip',
    ];

    protected $casts = [
        'success' => 'boolean',
        'error' => 'array',
        'request_data' => 'array',
        'response_data' => 'array',
        'source' => 'integer',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function authApp(): BelongsTo
    {
        return $this->belongsTo(AuthApp::class);
    }

    public function scopeIndividual($query)
    {
        return $query->where('type', 'individual');
    }

    public function scopeNonIndividual($query)
    {
        return $query->where('type', 'non_individual');
    }

    public function scopeCompleted($query)
    {
        return $query->where('success', true)->where('status', '000');
    }
}
