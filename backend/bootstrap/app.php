<?php

use App\Http\Middleware\AuthenticateFromGatewayHeaders;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware) {
        $middleware->api(prepend: [
            AuthenticateFromGatewayHeaders::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions) {
        // AuthorizationException is mapped to AccessDeniedHttpException by
        // Handler::prepareException() before custom renderers are checked,
        // so we must type-hint the transformed exception class.
        $exceptions->render(function (AccessDeniedHttpException $e, Request $request) {
            return response()->json(['error' => 'Forbidden'], 403);
        });
    })->create();
