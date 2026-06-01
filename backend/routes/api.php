<?php

use App\Http\Controllers\StoreController;
use Illuminate\Support\Facades\Route;

Route::get('/stores',         [StoreController::class, 'index']);
Route::get('/stores/{store}', [StoreController::class, 'show']);

Route::post('/stores',          [StoreController::class, 'store']);
Route::patch('/stores/{store}', [StoreController::class, 'update']);
Route::delete('/stores/{store}', [StoreController::class, 'destroy']);
