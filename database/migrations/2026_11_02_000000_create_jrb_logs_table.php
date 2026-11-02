<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('jrb_logs', function (Blueprint $table) {
            $table->id();
            $table->string('label');                              // e.g. "Non-Individual First-Level Lookup"
            $table->string('method', 8);
            $table->string('endpoint');                           // JRB path, no token
            $table->json('request')->nullable();                  // photo stripped
            $table->unsignedSmallInteger('http_status')->nullable();
            $table->longText('response')->nullable();             // JRB's body exactly as received
            $table->unsignedInteger('duration_ms')->nullable();
            $table->text('error')->nullable();                    // transport failure, when JRB never answered
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('auth_app_id')->nullable()->constrained()->nullOnDelete();
            $table->string('ip', 45)->nullable();
            $table->timestamps();

            $table->index('created_at');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('jrb_logs');
    }
};
