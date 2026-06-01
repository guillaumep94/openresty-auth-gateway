<?php

use App\Models\Store;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

// ─── helpers ─────────────────────────────────────────────────────────────────

function storePayload(array $overrides = []): array
{
    return array_merge([
        'name'          => 'Test Store',
        'address'       => '1 rue de la Paix',
        'postal_code'   => '75001',
        'city'          => 'Paris',
        'phone'         => '+33.1.00.00.00.00',
        'opening_hours' => ['Monday' => '09:00 - 18:00'],
    ], $overrides);
}

function gatewayHeaders(array $extra = []): array
{
    return array_merge(['X-Internal-Token' => config('gateway.internal_token')], $extra);
}

function asManager(): array
{
    return gatewayHeaders(['X-User-Roles' => 'store-manager']);
}

function asGuest(): array
{
    return gatewayHeaders();
}

// ─── X-Internal-Token ────────────────────────────────────────────────────────

it('returns 401 when X-Internal-Token is missing', function () {
    $this->getJson('/api/stores')->assertUnauthorized();
});

it('returns 401 when X-Internal-Token is wrong', function () {
    $this->withHeaders(['X-Internal-Token' => 'wrong'])
        ->getJson('/api/stores')
        ->assertUnauthorized();
});

// ─── GET /api/stores ──────────────────────────────────────────────────────────

it('lists stores wrapped in data with meta', function () {
    Store::create(storePayload());

    $this->withHeaders(asGuest())
        ->getJson('/api/stores')
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonStructure(['data', 'meta' => ['user_id', 'user_email', 'user_name']]);
});

it('returns stores ordered by city then name', function () {
    Store::create(storePayload(['name' => 'Z Shop', 'city' => 'Lyon']));
    Store::create(storePayload(['name' => 'A Shop', 'city' => 'Paris']));
    Store::create(storePayload(['name' => 'A Shop', 'city' => 'Lyon']));

    $data = $this->withHeaders(asGuest())->getJson('/api/stores')->json('data');

    expect($data[0])->toMatchArray(['city' => 'Lyon', 'name' => 'A Shop'])
        ->and($data[1])->toMatchArray(['city' => 'Lyon', 'name' => 'Z Shop'])
        ->and($data[2])->toMatchArray(['city' => 'Paris']);
});

it('populates meta from gateway headers', function () {
    $this->withHeaders(gatewayHeaders([
        'X-User-ID'    => '42',
        'X-User-Email' => 'user@example.com',
        'X-User-Name'  => 'John',
    ]))->getJson('/api/stores')
        ->assertOk()
        ->assertJson(['meta' => [
            'user_id'    => '42',
            'user_email' => 'user@example.com',
            'user_name'  => 'John',
        ]]);
});

// ─── GET /api/stores/{store} ──────────────────────────────────────────────────

it('shows a single store', function () {
    $store = Store::create(storePayload());

    $this->withHeaders(asGuest())
        ->getJson("/api/stores/{$store->id}")
        ->assertOk()
        ->assertJsonStructure(['data' => ['id', 'name', 'address', 'postal_code', 'city', 'phone', 'opening_hours', 'created_at', 'updated_at']])
        ->assertJsonPath('data.id', $store->id)
        ->assertJsonPath('data.name', $store->name);
});

it('returns 404 for an unknown store', function () {
    $this->withHeaders(asGuest())
        ->getJson('/api/stores/999')
        ->assertNotFound();
});

// ─── POST /api/stores ─────────────────────────────────────────────────────────

it('creates a store with the manager role', function () {
    $payload = storePayload();

    $this->withHeaders(asManager())
        ->postJson('/api/stores', $payload)
        ->assertCreated()
        ->assertJsonPath('data.name', $payload['name'])
        ->assertJsonPath('data.city', $payload['city']);

    $this->assertDatabaseHas('stores', ['name' => $payload['name']]);
});

it('returns 403 when creating without the manager role', function () {
    $this->withHeaders(asGuest())
        ->postJson('/api/stores', storePayload())
        ->assertForbidden()
        ->assertJson(['error' => 'Forbidden']);
});

it('returns 422 when required fields are missing on create', function () {
    $this->withHeaders(asManager())
        ->postJson('/api/stores', [])
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['name', 'address', 'postal_code', 'city']);
});

it('returns 422 when opening_hours contains non-string values on create', function () {
    $this->withHeaders(asManager())
        ->postJson('/api/stores', storePayload(['opening_hours' => ['Monday' => 123]]))
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['opening_hours.Monday']);
});

it('returns 422 when opening_hours contains empty strings on create', function () {
    $this->withHeaders(asManager())
        ->postJson('/api/stores', storePayload(['opening_hours' => ['Monday' => '']]))
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['opening_hours.Monday']);
});

// ─── PATCH /api/stores/{store} ────────────────────────────────────────────────

it('updates a store with the manager role', function () {
    $store = Store::create(storePayload());

    $this->withHeaders(asManager())
        ->patchJson("/api/stores/{$store->id}", ['name' => 'Updated'])
        ->assertOk()
        ->assertJsonPath('data.name', 'Updated');

    $this->assertDatabaseHas('stores', ['id' => $store->id, 'name' => 'Updated']);
});

it('returns 403 when updating without the manager role', function () {
    $store = Store::create(storePayload());

    $this->withHeaders(asGuest())
        ->patchJson("/api/stores/{$store->id}", ['name' => 'Updated'])
        ->assertForbidden()
        ->assertJson(['error' => 'Forbidden']);
});

it('returns 404 when updating an unknown store', function () {
    $this->withHeaders(asManager())
        ->patchJson('/api/stores/999', ['name' => 'X'])
        ->assertNotFound();
});

it('returns 422 when opening_hours contains non-string values on update', function () {
    $store = Store::create(storePayload());

    $this->withHeaders(asManager())
        ->patchJson("/api/stores/{$store->id}", ['opening_hours' => ['Monday' => false]])
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['opening_hours.Monday']);
});

it('returns 422 when opening_hours contains empty strings on update', function () {
    $store = Store::create(storePayload());

    $this->withHeaders(asManager())
        ->patchJson("/api/stores/{$store->id}", ['opening_hours' => ['Monday' => '']])
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['opening_hours.Monday']);
});

// ─── DELETE /api/stores/{store} ───────────────────────────────────────────────

it('deletes a store with the manager role', function () {
    $store = Store::create(storePayload());

    $this->withHeaders(asManager())
        ->deleteJson("/api/stores/{$store->id}")
        ->assertNoContent();

    $this->assertDatabaseMissing('stores', ['id' => $store->id]);
});

it('returns 403 when deleting without the manager role', function () {
    $store = Store::create(storePayload());

    $this->withHeaders(asGuest())
        ->deleteJson("/api/stores/{$store->id}")
        ->assertForbidden()
        ->assertJson(['error' => 'Forbidden']);
});

it('returns 404 when deleting an unknown store', function () {
    $this->withHeaders(asManager())
        ->deleteJson('/api/stores/999')
        ->assertNotFound();
});
