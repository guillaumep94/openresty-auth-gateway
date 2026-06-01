<?php

namespace App\Http\Controllers;

use App\Http\Requests\CreateStoreRequest;
use App\Http\Requests\UpdateStoreRequest;
use App\Http\Resources\StoreResource;
use App\Models\Store;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\Gate;

class StoreController extends Controller
{
    public function index(Request $request): AnonymousResourceCollection
    {
        Gate::authorize('viewAny', Store::class);

        return StoreResource::collection(Store::orderBy('city')->orderBy('name')->get())
            ->additional(['meta' => [
                'user_id'    => $request->header('X-User-ID'),
                'user_email' => $request->header('X-User-Email'),
                'user_name'  => $request->header('X-User-Name'),
            ]]);
    }

    public function show(Store $store): StoreResource
    {
        Gate::authorize('view', $store);

        return StoreResource::make($store);
    }

    public function store(CreateStoreRequest $request): JsonResponse
    {
        Gate::authorize('create', Store::class);

        return StoreResource::make(Store::create($request->validated()))
            ->response()
            ->setStatusCode(201);
    }

    public function update(UpdateStoreRequest $request, Store $store): StoreResource
    {
        Gate::authorize('update', $store);

        $store->update($request->validated());

        return StoreResource::make($store->fresh());
    }

    public function destroy(Store $store): JsonResponse
    {
        Gate::authorize('delete', $store);

        $store->delete();

        return response()->json(null, 204);
    }
}
