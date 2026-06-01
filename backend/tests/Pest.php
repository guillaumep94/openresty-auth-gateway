<?php

// Bind all Feature tests to Laravel's TestCase so that $this->getJson(),
// $this->withHeaders(), assertDatabaseHas(), etc. are available.
// RefreshDatabase is declared per-file via uses() in each test file.
uses(Tests\TestCase::class)->in('Feature');
