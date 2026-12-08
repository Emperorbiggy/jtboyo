<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AuthApp;
use App\Services\TokenService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Validator;
use App\Support\Permissions;

class ApiController extends Controller
{
    public function generateToken(Request $request, TokenService $tokenService)
    {
        $validator = Validator::make($request->all(), [
            'app_name' => 'required|string|max:255',
            'full_name' => 'required|string|max:255',
            'email' => 'required|email|max:255',
            'whitelisted_ips' => 'required|string',
            'description' => 'nullable|string',
            'permissions' => 'nullable|array',
            'permissions.*' => 'in:' . implode(',', Permissions::all()),
        ]);

    if ($validator->fails()) {
        return response()->json([
            'error' => 'Validation failed',
            'messages' => $validator->errors(),
        ], 422);
    }

    $data = $validator->validated();
    $token = $tokenService->generateToken($data['app_name']);

    $authApp = AuthApp::create([
        'app_name' => $data['app_name'],
        'full_name' => $data['full_name'],
        'email' => $data['email'],
        'token' => $token,
        'whitelisted_ips' => explode(',', $data['whitelisted_ips']), // ✅ fixed
        'request_count' => 0,
        'status' => true,
        'description' => $data['description'] ?? null,
        'last_accessed_at' => null,
        'permissions' => $data['permissions'] ?? [],
    ]);

    // Email the API key to the consultant.
    try {
        Mail::raw("Your JRB API key has been issued.\n\n"
            . "App: {$authApp->app_name}\n"
            . "Contact: {$authApp->full_name} <{$authApp->email}>\n"
            . "API Token: {$token}\n"
            . "Whitelisted IPs: " . implode(', ', $authApp->whitelisted_ips) . "\n\n"
            . "Keep this token secret. Pass it as a Bearer token in the Authorization header.\n",
            function ($message) use ($authApp) {
                $message->to($authApp->email, $authApp->full_name)
                    ->subject('Your JRB API Key');
            });
    } catch (\Throwable $e) {
        Log::channel('api')->warning('Failed to email API key', [
            'app_id' => $authApp->id,
            'email' => $authApp->email,
            'exception' => $e->getMessage(),
        ]);
    }

    return response()->json([
        'success' => true,
        'message' => 'Token generated successfully. API key has been emailed to ' . $authApp->email,
        'data' => $authApp,
    ], 201);
}


    public function getAllAuthApps()
    {
        $apps = AuthApp::orderByDesc('created_at')->get();

        return response()->json([
            'success' => true,
            'data' => $apps
        ]);
    }

    public function updateApp(Request $request, $id)
{
    $authApp = AuthApp::find($id);
    if (!$authApp) {
        return response()->json(['success' => false, 'message' => 'App not found.'], 404);
    }

    $validator = Validator::make($request->all(), [
        'app_name' => 'required|string|max:255',
        'full_name' => 'required|string|max:255',
        'email' => 'required|email|max:255',
        'whitelisted_ips' => 'required|string',
        'description' => 'nullable|string',
        'permissions' => 'nullable|array',
        'permissions.*' => 'in:' . implode(',', Permissions::all()),
    ]);

    if ($validator->fails()) {
        return response()->json(['error' => 'Validation failed', 'messages' => $validator->errors()], 422);
    }

    $authApp->update([
        'app_name' => $request->app_name,
        'full_name' => $request->full_name,
        'email' => $request->email,
        'whitelisted_ips' => explode(',', $request->whitelisted_ips), // ✅ fixed
        'description' => $request->description,
        'permissions' => $request->permissions ?? [],
    ]);

    return response()->json(['success' => true, 'message' => 'App updated successfully.', 'data' => $authApp]);
}

    public function deleteApp($id)
    {
        $authApp = AuthApp::find($id);
        if (!$authApp) {
            return response()->json(['success' => false, 'message' => 'App not found.'], 404);
        }

        $authApp->delete();

        return response()->json(['success' => true, 'message' => 'App deleted successfully.']);
    }

    public function toggleStatus($id)
    {
        $authApp = AuthApp::find($id);
        if (!$authApp) {
            return response()->json(['success' => false, 'message' => 'App not found.'], 404);
        }

        $authApp->status = !$authApp->status;
        $authApp->save();

        return response()->json([
            'success' => true,
            'message' => 'App status updated.',
            'data' => [
                'id' => $authApp->id,
                'status' => $authApp->status
            ]
        ]);
    }
}
