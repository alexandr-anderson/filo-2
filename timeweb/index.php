<?php
declare(strict_types=1);

require_once __DIR__ . '/catalog-store.php';

function escapeHtml(string $text): string
{
    return htmlspecialchars($text, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

function productSchema(array $product, string $site): string
{
    $schema = [
        '@context' => 'https://schema.org', '@type' => 'Product',
        'name' => $product['name'], 'description' => $product['description'],
        'brand' => ['@type' => 'Brand', 'name' => 'Filó Professional'],
        'image' => array_map(fn($src) => $site . $src, $product['images']),
    ];
    foreach ($product['variants'] as $variant) {
        if ($variant['retail'] === null) {
            continue;
        }
        $schema['offers'][] = [
            '@type' => 'Offer', 'sku' => $variant['sku'], 'priceCurrency' => 'RUB',
            'price' => $variant['retail'], 'url' => $site . '/product/' . $product['slug'],
            'availability' => 'https://schema.org/' . ($variant['available'] ? 'InStock' : 'OutOfStock'),
        ];
    }
    return '<script type="application/ld+json">' . json_encode($schema, ENCODING) . '</script>';
}

function siteMapResponse(array $paths, string $site): never
{
    header('Content-Type: application/xml; charset=utf-8');
    echo '<?xml version="1.0" encoding="UTF-8"?>';
    echo '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">';
    foreach ($paths as $page) {
        echo '<url><loc>', escapeHtml($site . $page), '</loc></url>';
    }
    echo '</urlset>';
    exit;
}

// Keep noindex on errors, unconfigured mirrors, demo data and private routes.
header('X-Robots-Tag: noindex, nofollow');
try {
    $config = is_file(PRIVATE_DIR . 'config.php') ? require PRIVATE_DIR . 'config.php' : [];
    $catalog = readCatalog();
    $catalog['products'] = array_values(array_filter($catalog['products'], fn($p) => $p['visible'] === true));
    $settings = $catalog['settings'];
    $live = ($settings['demo'] ?? true) === false;
    $site = rtrim(strtolower((string)($config['site_url'] ?? '')), '/');
    if (!preg_match('~^https://[a-z0-9.-]+$~D', $site) || !filter_var($site, FILTER_VALIDATE_URL)) {
        $site = '';
    }
    $primaryHost = $site !== '' && $site === 'https://' . strtolower($_SERVER['HTTP_HOST'] ?? '');
    $publish = $live && $primaryHost && ($config['enable_indexing'] ?? false) === true;
    $counter = $live && $primaryHost ? max(0, (int)($config['metrika_id'] ?? 0)) : 0;
    $path = rtrim(explode('?', $_SERVER['REQUEST_URI'] ?? '/', 2)[0], '/') ?: '/';
    if (in_array($path, ['/index.htm', '/index.html', '/index.php'], true)) {
        $path = '/';
    }
    $products = [];
    foreach ($catalog['products'] as $item) {
        $products['/product/' . $item['slug']] = $item;
    }
    $paths = ['/', '/catalog', '/partners', '/about', '/delivery', '/contacts', ...array_keys($products)];
    if ($path === '/robots.txt') {
        header('Content-Type: text/plain; charset=utf-8');
        echo "User-agent: *\n";
        echo $publish
            ? "Disallow: /admin\nDisallow: /api/\nDisallow: /cart\nSitemap: $site/sitemap.xml\n"
            : "Disallow: /\n";
        exit;
    }
    if ($path === '/sitemap.xml') {
        siteMapResponse($publish ? $paths : [], $site);
    }

    $pages = [
        '/' => ['Бразильская косметика для волос', 'Косметика Filó для мастеров, салонов и домашнего ухода. Розничные и оптовые цены за каждый объём.'],
        '/catalog' => ['Каталог', 'Линейки Filó Professional для ухода за волосами. Сравните цены и наличие по объёмам.'],
        '/partners' => ['Салонам и мастерам', 'Оптовые заказы косметики Filó и условия сотрудничества для салонов и мастеров.'],
        '/about' => ['О бренде', 'Знакомство с бразильской косметикой Filó Professional и региональным дистрибьютором.'],
        '/delivery' => ['Доставка и оплата', 'Как получить и оплатить заказ у регионального дистрибьютора Filó.'],
        '/contacts' => ['Контакты', 'Как связаться с дистрибьютором Filó и уточнить условия заказа.'],
        '/cart' => ['Корзина', 'Сверьте состав и количество товаров перед подготовкой заявки.'],
        '/privacy' => ['Конфиденциальность', 'Политика обработки персональных данных.'],
        '/consent' => ['Согласие на обработку данных', 'Сведения об обработке данных при оформлении заявки.'],
        '/returns' => ['Возврат', 'Условия возврата товара.'],
        '/offer' => ['Оферта', 'Условия заказа товаров.'],
    ];
    $product = $products[$path] ?? null;
    if ($product) {
        $title = $product['name'];
        $description = $product['description'] ?: $title . ' · Filó Professional';
    } elseif (isset($pages[$path])) {
        [$title, $description] = $pages[$path];
    } else {
        http_response_code(404);
        $title = 'Страница не найдена';
        $description = 'Загляните в каталог Filó Professional.';
    }

    $index = $publish && in_array($path, $paths, true);
    $robots = $index ? 'index,follow' : 'noindex,nofollow';
    $heading = escapeHtml($title);
    $titleTag = $heading . ' | Filó Professional';
    $summary = escapeHtml($description);
    $head = '<title>' . $titleTag . '</title>'
        . '<meta name="description" content="' . $summary . '">'
        . '<meta name="robots" content="' . $robots . '">'
        . '<meta property="og:locale" content="ru_RU">'
        . '<meta property="og:site_name" content="Filó Professional">'
        . '<meta property="og:type" content="' . ($product ? 'product' : 'website') . '">'
        . '<meta property="og:title" content="' . $titleTag . '">'
        . '<meta property="og:description" content="' . $summary . '">';
    if ($site && in_array($path, $paths, true)) {
        $canonical = escapeHtml($site . $path);
        $head .= '<link rel="canonical" href="' . $canonical . '">'
            . '<meta property="og:url" content="' . $canonical . '">';
        $image = $product ? ($product['images'][0] ?? '') : ($catalog['products'][0]['images'][0] ?? '');
        if ($image) {
            $head .= '<meta property="og:image" content="' . escapeHtml($site . $image) . '">';
        }
        if ($product && $live) {
            $head .= productSchema($product, $site);
        }
    }

    // Only the visible catalog enters the HTML. JSON_HEX_TAG prevents script termination in product text.
    $payload = '<script id="filo-catalog" type="application/json" data-counter="' . $counter . '">'
        . json_encode($catalog, ENCODING) . '</script>';
    $payload .= '<noscript><main class="wrap"><h1>' . $heading . '</h1><p>' . $summary . '</p>';
    if ($path === '/' || $path === '/catalog') {
        foreach ($products as $url => $entry) {
            $payload .= '<p><a class="text-link" href="' . escapeHtml($url) . '">' . escapeHtml($entry['name']) . '</a></p>';
        }
    } else {
        $payload .= '<a class="text-link" href="/catalog">Каталог</a>';
    }
    $payload .= '<p>Для оформления заказа включите JavaScript.</p></main></noscript>';
    $shell = file_get_contents(PRIVATE_DIR . 'shell.html');
    if (!$shell) {
        throw new RuntimeException('Template unavailable');
    }
    $document = strtr($shell, ['<!--metadata-->' => $head, '<!--catalog-->' => $payload]);
    if ($index) {
        header('X-Robots-Tag: index, follow');
    }
    header('Content-Type: text/html; charset=utf-8');
    echo $document;
} catch (Throwable $e) {
    // Serve the bundled noindex preview during an update. Its API request can be retried.
    http_response_code(503);
    header('Content-Type: text/html; charset=utf-8');
    header('Retry-After: 60');
    if (is_file(__DIR__ . '/index.html')) {
        readfile(__DIR__ . '/index.html');
    } else {
        echo '<!doctype html><html lang="ru"><title>Filó Professional</title><p>Каталог временно недоступен. Попробуйте через минуту.</p></html>';
    }
}
