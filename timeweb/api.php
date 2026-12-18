<?php
declare(strict_types=1);

require_once __DIR__ . '/catalog-store.php';
if (!in_array($_SERVER['REQUEST_METHOD'], ['GET', 'HEAD'], true)) {
    header('Allow: GET, HEAD');
    jsonResponse(['error' => 'Нужен запрос GET.'], 405);
}

try {
    $catalog = readCatalog();
    jsonResponse([
        'products' => array_values(array_filter($catalog['products'], fn($p) => $p['visible'] === true)),
        'categories' => $catalog['categories'],
        'settings' => $catalog['settings'],
    ]);
} catch (Throwable $e) {
    jsonResponse(['error' => 'Каталог временно недоступен.'], 503);
}
