FROM php:8.3-cli-alpine

RUN apk add --no-cache git curl zip unzip sqlite sqlite-dev && \
    docker-php-ext-install pdo pdo_sqlite && \
    curl -sS https://getcomposer.org/installer | php -- --install-dir=/usr/local/bin --filename=composer

WORKDIR /app

# Bootstrap Laravel project (layer is cached as long as composer.json does not change)
RUN composer create-project --prefer-dist laravel/laravel:^11 /laravel-base --no-interaction && \
    cp -r /laravel-base/. /app/ && \
    rm -rf /laravel-base

# Testing framework — Pest runs on top of PHPUnit and handles the function-based test syntax
# Pest v3 is compatible with PHPUnit 11 (bundled with Laravel 11).
# -W allows Composer to adjust PHPUnit to the highest version Pest v3 accepts.
RUN composer require "pestphp/pest:^3" "pestphp/pest-plugin-laravel:^3" --dev --no-interaction -W --working-dir=/app

# Application-specific files
COPY config/ config/
COPY app/Http/Controllers/ app/Http/Controllers/
COPY app/Http/Middleware/ app/Http/Middleware/
COPY app/Http/Requests/ app/Http/Requests/
COPY app/Http/Resources/ app/Http/Resources/
COPY app/Models/ app/Models/
COPY app/Policies/ app/Policies/
COPY database/migrations/ database/migrations/
COPY database/seeders/ database/seeders/
COPY routes/api.php routes/api.php
COPY bootstrap/app.php bootstrap/app.php

RUN cp .env.example .env && \
    php artisan key:generate && \
    chmod -R 775 storage bootstrap/cache

COPY phpunit.xml phpunit.xml
COPY tests/ tests/

COPY entrypoint.sh /entrypoint.sh
RUN chmod +x /entrypoint.sh

EXPOSE 8000
ENTRYPOINT ["/entrypoint.sh"]
