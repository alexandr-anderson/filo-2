<?php
declare(strict_types=1);

ini_set('display_errors', '0');
header('Cache-Control: no-store, private');
header('X-Content-Type-Options: nosniff');

// Keep even hidden products and failed login counters outside public_html.
const PRIVATE_DIR = __DIR__ . '/../private/';
const CATALOG_FILE = PRIVATE_DIR . 'catalog.json';
const ENCODING = JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG;

function jsonResponse(array $data, int $status = 200): never
{
    $json = json_encode($data, ENCODING);
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    echo $json;
    exit;
}

// Readers see a complete revision. A separate lock serializes read/modify/write.
function withLock(string $name, callable $work): mixed
{
    $fp = fopen(PRIVATE_DIR . $name . '.lock', 'c');
    if (!$fp || !flock($fp, LOCK_EX)) {
        throw new RuntimeException('Lock unavailable');
    }
    try {
        return $work();
    } finally {
        fclose($fp);
    }
}

function readData(string $file): array
{
    return json_decode(file_get_contents($file), true, 32, JSON_THROW_ON_ERROR);
}

function writeData(string $file, array $data): void
{
    $json = json_encode($data, ENCODING);
    $tmp = $file . '.' . bin2hex(random_bytes(12)) . '.tmp';
    if (file_put_contents($tmp, $json) !== strlen($json) || !rename($tmp, $file)) {
        @unlink($tmp);
        throw new RuntimeException('Write failed');
    }
}

function readCatalog(): array
{
    $catalog = readData(is_file(CATALOG_FILE) ? CATALOG_FILE : PRIVATE_DIR . 'seed.json');
    foreach (['categories', 'products'] as $key) {
        usort($catalog[$key], fn($a, $b) => $a['sort'] <=> $b['sort']);
    }
    return $catalog;
}

function revision(array $catalog): string
{
    return hash('sha256', json_encode($catalog, ENCODING));
}
