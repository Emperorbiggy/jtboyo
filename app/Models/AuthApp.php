<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class AuthApp extends Model
{
    protected $fillable = [
        'app_name',
        'full_name',
        'email',
        'token',
        'whitelisted_ips',
        'permissions',
        'request_count',
        'status',
        'last_accessed_at',
        'description',
    ];

    protected $casts = [
        'whitelisted_ips' => 'array',
        'permissions' => 'array',
        'last_accessed_at' => 'datetime',
        'status' => 'boolean',
    ];

    /**
     * Check if this app is allowed to call a given permission key.
     * An empty or null permissions list means no endpoint access.
     */
    public function hasPermission(string $permission): bool
    {
        return in_array($permission, (array) $this->permissions, true);
    }
}
