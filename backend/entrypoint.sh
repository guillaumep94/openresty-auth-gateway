#!/bin/sh
set -e
cd /app

mkdir -p database/data
touch database/data/database.sqlite

# Write runtime-injected env vars to .env so all PHP processes see them.
# PHP's built-in server forks a child process per request; forked children
# do NOT inherit the parent's exported env vars, so values that live only in
# the container environment are invisible to request handlers.
grep -v "^DB_DATABASE=\|^INTERNAL_TOKEN=" .env > .env.tmp && mv .env.tmp .env
echo "DB_DATABASE=/app/database/data/database.sqlite" >> .env
echo "INTERNAL_TOKEN=${INTERNAL_TOKEN}" >> .env

php artisan config:clear
php artisan migrate --force

COUNT=$(sqlite3 /app/database/data/database.sqlite "SELECT COUNT(*) FROM stores;" 2>/dev/null || echo "0")
if [ "$COUNT" = "0" ]; then
    php artisan db:seed --force
fi

exec php artisan serve --host=0.0.0.0 --port=8000
