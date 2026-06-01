<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Auth\GenericUser;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Symfony\Component\HttpFoundation\Response;

class AuthenticateFromGatewayHeaders
{
    public function handle(Request $request, Closure $next): Response
    {
        $expected = config('gateway.internal_token');
        $actual   = $request->header('X-Internal-Token', '');

        if (empty($expected) || !hash_equals($expected, $actual)) {
            return response()->json(['error' => 'Unauthorized'], 401);
        }

        $roles = array_values(array_filter(explode(',', $request->header('X-User-Roles', ''))));

        Auth::setUser(new GenericUser([
            'id'    => $request->header('X-User-ID'),
            'email' => $request->header('X-User-Email'),
            'name'  => $request->header('X-User-Name'),
            'roles' => $roles,
        ]));

        return $next($request);
    }
}
