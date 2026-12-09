<?php

namespace Tests\Feature\Auth;

use Tests\TestCase;

class UnauthenticatedApiTest extends TestCase
{
    public function test_unauthenticated_api_request_without_json_accept_header_returns_401(): void
    {
        // No Accept header: previously this crashed with "Route [login] not defined" (500).
        $response = $this->get('/api/v1/crm/customers');

        $response->assertStatus(401);
        $response->assertJson(['message' => 'Unauthenticated.']);
    }

    public function test_unauthenticated_api_request_with_json_accept_header_returns_401(): void
    {
        $response = $this->getJson('/api/v1/crm/customers');

        $response->assertStatus(401);
    }
}