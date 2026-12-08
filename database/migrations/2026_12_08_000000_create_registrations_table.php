<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('registrations', function (Blueprint $table) {
            $table->id();
            $table->string('type'); // 'individual' | 'non_individual'
            $table->string('tax_id')->nullable(); // Tax ID returned by JRB on success
            $table->string('status')->nullable(); // JRB status code: 000, 001, 003, 004, etc.
            $table->text('message')->nullable(); // JRB response message
            $table->integer('source')->nullable(); // JRB source field
            $table->boolean('success')->default(false);
            $table->json('error')->nullable(); // JRB error details
            $table->json('request_data'); // All form fields submitted
            $table->json('response_data')->nullable(); // Full JRB response body
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('auth_app_id')->nullable()->constrained()->nullOnDelete();
            $table->string('ip')->nullable();
            $table->timestamps();

            $table->index(['type', 'status']);
            $table->index('tax_id');
            $table->index('created_at');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('registrations');
    }
};
