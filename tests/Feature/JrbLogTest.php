<?php

namespace Tests\Feature;

use App\Models\AuthApp;
use App\Models\JrbLog;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class JrbLogTest extends TestCase
{
    use RefreshDatabase;

    // Exactly as JRB sent it in production on 2026-10-31.
    protected const RAW = '{"success":false,"message":"Lookup failed","status":404,"data":{"source":"external_verify","mismatch_fields":null}}';

    protected function setUp(): void
    {
        parent::setUp();

        config([
            'services.jrb.base_url' => 'https://jrb.test:8311',
            'services.jrb.email' => 'ops@example.com',
            'services.jrb.password' => 'secret',
        ]);

        Http::fake([
            'jrb.test:8311/api/v1/Account/login*' => Http::response(['success' => 'true', 'tokenId' => 'TOK']),
            'jrb.test:8311/api/v1/NonIndividual/first-level/taxid/lookup*' => Http::response(self::RAW, 200, ['Content-Type' => 'application/json']),
        ]);
    }

    public function test_console_call_is_recorded_with_raw_response_and_user(): void
    {
        $user = User::factory()->create(['permissions' => ['non_individual.lookup']]);

        $this->actingAs($user)
            ->postJson('/api/jrb/non-individual/lookup', ['regNo' => 'RC8500141', 'organizationTypeId' => 3])
            ->assertOk()
            ->assertJsonPath('message', 'Lookup failed');

        $log = JrbLog::sole();
        $this->assertSame(self::RAW, $log->response);
        $this->assertSame(200, $log->http_status);
        $this->assertSame('RC8500141', $log->request['regNo']);
        $this->assertSame($user->id, $log->user_id);
        $this->assertNull($log->auth_app_id);
    }

    public function test_partner_api_call_is_recorded_against_its_key(): void
    {
        $app = AuthApp::create([
            'app_name' => 'Consultant A', 'token' => 'key', 'whitelisted_ips' => ['127.0.0.1'], 'request_count' => 0, 'status' => true,
        ]);

        $this->withToken('key')->postJson('/api/v1/non-individual/lookup', ['regNo' => 'RC8500141', 'organizationTypeId' => 3]);

        $this->assertSame($app->id, JrbLog::sole()->auth_app_id);
    }

    public function test_log_page_needs_permission_and_finds_by_value(): void
    {
        JrbLog::create(['label' => 'Non-Individual First-Level Lookup', 'method' => 'POST', 'endpoint' => '/x', 'request' => ['regNo' => 'RC8500141'], 'http_status' => 200, 'response' => self::RAW]);
        JrbLog::create(['label' => 'TaxID Verification', 'method' => 'POST', 'endpoint' => '/y', 'request' => ['taxId' => '999'], 'http_status' => 200, 'response' => '{"statusCode":"200"}']);

        $this->actingAs(User::factory()->create())->get('/jrb-logs')->assertForbidden();

        $this->actingAs(User::factory()->create(['permissions' => ['logs.view']]))
            ->get('/jrb-logs?search=RC8500141')
            ->assertOk()
            ->assertInertia(fn ($page) => $page->component('JrbLogs/Index')->where('logs.total', 1));

        $this->actingAs(User::factory()->create(['permissions' => ['logs.view']]))
            ->get('/jrb-logs?outcome=failed')
            ->assertInertia(fn ($page) => $page->where('logs.total', 1)->where('logs.data.0.label', 'Non-Individual First-Level Lookup'));
    }
}
