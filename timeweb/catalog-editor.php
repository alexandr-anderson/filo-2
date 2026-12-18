<?php
declare(strict_types=1);

require_once __DIR__ . '/catalog-store.php';

function checkValue(bool $ok, string $message = 'Проверьте значения полей.'): void
{
    if (!$ok) {
        throw new InvalidArgumentException($message);
    }
}

function field(array $input, string $key, int $max = 120, bool $required = false): string
{
    checkValue(is_string($input[$key] ?? null));
    $value = trim($input[$key]);
    checkValue(!$required || $value !== '', 'Заполните обязательные поля.');
    checkValue(preg_match('/^.{0,' . $max . '}$/usD', $value) === 1,
        'Превышена допустимая длина поля, максимум ' . $max . ' символов.');
    return $value;
}

function integer(mixed $value, int $min = -1000000, int $max = 1000000): int
{
    checkValue(is_int($value) && $value >= $min && $value <= $max,
        "Нужно целое число от $min до $max.");
    return $value;
}

function price(array $row, string $column): ?int
{
    checkValue(array_key_exists($column, $row));
    return $row[$column] === null ? null : integer($row[$column], 0, 100000000);
}

function flag(array $row, string $key): bool
{
    checkValue(is_bool($row[$key] ?? null));
    return $row[$key];
}

function saveSettings(array $data): array
{
    $s = [
        'phone' => field($data, 'phone', 80),
        'email' => field($data, 'email', 254),
        'telegram' => field($data, 'telegram', 33),
        'demo' => flag($data, 'demo'),
        'wholesaleMode' => field($data, 'wholesaleMode', 4),
    ];
    foreach (['region', 'warehouse', 'hours'] as $name) {
        $s[$name] = field($data, $name, 500);
    }
    foreach (['delivery', 'payment', 'company', 'about'] as $name) {
        $s[$name] = field($data, $name, 8000);
    }
    checkValue((bool)preg_match('/^[0-9 ()+.-]*$/D', $s['phone']), 'Проверьте номер телефона.');
    checkValue(!$s['email'] || filter_var($s['email'], FILTER_VALIDATE_EMAIL) !== false, 'Проверьте почту.');
    checkValue((bool)preg_match('/^(?:@?[A-Za-z][A-Za-z0-9_]{4,31})?$/D', $s['telegram']),
        'Укажите имя Telegram без ссылки, от 5 до 32 символов.');
    $s['telegram'] = ltrim($s['telegram'], '@');
    checkValue(in_array($s['wholesaleMode'], ['cart', 'sku', 'off'], true));
    $s['threshold'] = $s['wholesaleMode'] === 'off' ? null : integer($data['threshold'] ?? null, 1);
    return $s;
}

function categoryAction(array &$catalog, array $data, string $action): void
{
    $id = field($data, 'id', 64, true);
    checkValue((bool)preg_match('/^[a-zA-Z0-9_-]+$/D', $id), 'Проверьте код категории.');
    $key = array_search($id, array_column($catalog['categories'], 'id'), true);
    if ($action === 'removeCategory') {
        checkValue($key !== false);
        checkValue(!in_array($id, array_column($catalog['products'], 'categoryId'), true),
            'Сначала перенесите все товары из этой категории, включая скрытые.');
        array_splice($catalog['categories'], $key, 1);
        return;
    }
    checkValue($action === 'createCategory' ? $key === false : $key !== false,
        'Код категории занят или категория уже удалена.');
    $entry = ['id' => $id, 'name' => field($data, 'name', 120, true), 'sort' => integer($data['sort'] ?? null)];
    $catalog['categories'][$key === false ? count($catalog['categories']) : $key] = $entry;
}

function uploadPhoto(array $upload): string
{
    checkValue($upload['error'] === UPLOAD_ERR_OK && $upload['size'] <= 6 * 1024 * 1024
        && is_uploaded_file($upload['tmp_name']), 'Не удалось загрузить фото. Максимум 6 МБ на файл.');
    checkValue(function_exists('imagewebp') && function_exists('imagecreatefromstring'),
        'Для фото требуется расширение GD с поддержкой WebP.');
    $size = getimagesize($upload['tmp_name']);
    checkValue($size && in_array($size[2], [IMAGETYPE_JPEG, IMAGETYPE_PNG, IMAGETYPE_WEBP], true)
        && min($size[0], $size[1]) > 0 && max($size[0], $size[1]) <= 8000
        && $size[0] * $size[1] <= 14000000, 'Выберите JPG, PNG или WebP до 14 мегапикселей.');
    $source = imagecreatefromstring(file_get_contents($upload['tmp_name']));
    checkValue((bool)$source, 'Не удалось прочитать изображение.');
    $name = '/media/' . bin2hex(random_bytes(16));
    $dir = __DIR__ . '/media';
    if (!is_dir($dir) && !mkdir($dir, 0755, true)) {
        throw new RuntimeException('Photo directory unavailable');
    }
    foreach (['' => 1440, '-sm' => 480] as $suffix => $max) {
        $scale = min(1, $max / max($size[0], $size[1]));
        $w = max(1, (int)round($size[0] * $scale));
        $h = max(1, (int)round($size[1] * $scale));
        $image = imagecreatetruecolor($w, $h);
        imagealphablending($image, false);
        imagesavealpha($image, true);
        $path = __DIR__ . $name . $suffix . '.webp';
        if (!imagecopyresampled($image, $source, 0, 0, 0, 0, $w, $h, $size[0], $size[1])
            || !imagewebp($image, $path, 86) || !is_file($path) || !filesize($path)) {
            throw new RuntimeException('Image write failed');
        }
        unset($image);
    }
    return $name . '.webp';
}

function productAction(array &$catalog, array $data, string $action): void
{
    $slug = field($data, 'slug', 120, true);
    checkValue((bool)preg_match('/^[a-z0-9]+(?:-[a-z0-9]+)*$/D', $slug),
        'Для адреса используйте строчные латинские буквы и цифры, разделённые дефисом.');
    $products = &$catalog['products'];
    $key = array_search($slug, array_column($products, 'slug'), true);
    checkValue($action === 'createProduct' ? $key === false : $key !== false,
        'Адрес занят или товар уже удалён.');
    if ($action === 'removeProduct') {
        checkValue(!$products[$key]['visible'], 'Перед удалением скройте товар.');
        array_splice($products, $key, 1);
        return;
    }
    $item = [
        'slug' => $slug, 'name' => field($data, 'name', 120, true),
        'categoryId' => field($data, 'categoryId', 64, true),
        'line' => field($data, 'line'), 'task' => field($data, 'task'),
        'description' => field($data, 'description', 8000),
        'ingredients' => field($data, 'ingredients', 8000), 'usage' => field($data, 'usage', 8000),
        'visible' => flag($data, 'visible'), 'sort' => integer($data['sort'] ?? null),
    ];
    checkValue(in_array($item['categoryId'], array_column($catalog['categories'], 'id'), true),
        'Сначала выберите категорию.');
    $variants = $data['variants'] ?? null;
    checkValue(is_array($variants) && count($variants) >= 1 && count($variants) <= 50,
        'В товаре должно быть от 1 до 50 объёмов.');
    $used = [];
    foreach ($products as $other) {
        if ($other['slug'] !== $slug) {
            $used = array_merge($used, array_column($other['variants'], 'sku'));
        }
    }
    foreach ($variants as $row) {
        $sku = field($row, 'sku', 64, true);
        checkValue((bool)preg_match('~^[\p{L}0-9][\p{L}0-9./_-]*$~uD', $sku),
            'Артикул должен начинаться с буквы или цифры и не содержать пробелов.');
        checkValue(!preg_grep('~^' . preg_quote($sku, '~') . '$~iuD', $used), 'Артикул уже используется.');
        $used[] = $sku;
        $item['variants'][] = [
            'sku' => $sku, 'volume' => field($row, 'volume', 64, true),
            'retail' => price($row, 'retail'), 'wholesale' => price($row, 'wholesale'),
            'available' => flag($row, 'available'),
        ];
    }
    $images = $data['images'] ?? null;
    $existing = $key === false ? [] : $products[$key]['images'];
    checkValue(is_array($images) && count($images) <= 20 && count($images) === count(array_unique($images)));
    foreach ($images as $image) {
        checkValue(in_array($image, $existing, true));
    }
    $item['images'] = array_values($images);
    $photos = $_FILES['photos'] ?? [];
    $uploads = $photos['error'] ?? [];
    checkValue(count($uploads) + count($images) <= 20, 'Можно добавить до 20 фото.');
    foreach ($uploads as $i => $error) {
        $item['images'][] = uploadPhoto(['error' => $error, 'tmp_name' => $photos['tmp_name'][$i], 'size' => $photos['size'][$i]]);
    }
    $products[$key === false ? count($products) : $key] = $item;
}

function modifyCatalog(string $action, array $data, string $expected): array
{
    return withLock('catalog', function () use ($action, $data, $expected) {
        $catalog = readCatalog();
        checkValue(hash_equals(revision($catalog), $expected),
            'В другой вкладке изменили каталог. Обновите страницу и повторите правку.');
        switch ($action) {
            case 'settings':
                $catalog['settings'] = saveSettings($data);
                break;
            case 'createCategory':
            case 'saveCategory':
            case 'removeCategory':
                categoryAction($catalog, $data, $action);
                break;
            case 'createProduct':
            case 'saveProduct':
            case 'removeProduct':
                productAction($catalog, $data, $action);
                break;
            default:
                throw new InvalidArgumentException('Неизвестная операция.');
        }
        writeData(CATALOG_FILE, $catalog);
        return readCatalog();
    });
}
