<?php
declare(strict_types=1);

require_once __DIR__ . '/catalog-editor.php';

header('X-Robots-Tag: noindex, nofollow');
header("Content-Security-Policy: default-src 'self'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'; form-action 'self'");
header('Referrer-Policy: no-referrer');

function verifyLogin(string $password, string $hash): bool
{
    return withLock('login', function () use ($password, $hash) {
        $file = PRIVATE_DIR . 'attempts.json';
        $now = time();
        $key = hash_hmac('sha256', $_SERVER['REMOTE_ADDR'] ?? 'unknown', $hash);
        $attempts = is_file($file) ? readData($file) : [];
        $attempts = array_filter($attempts, fn($attempt) => $attempt['until'] > $now);
        $current = $attempts[$key] ?? ['until' => $now + 600, 'count' => 0];
        if ($current['count'] >= 6 || count($attempts) >= 500) {
            throw new InvalidArgumentException('Слишком много попыток. Повторите вход через 10 минут.');
        }
        $ok = strlen($password) <= 256 && password_verify($password, $hash);
        if ($ok) {
            unset($attempts[$key]);
        } else {
            ++$current['count'];
            $attempts[$key] = $current;
        }
        writeData($file, $attempts);
        return $ok;
    });
}

function goToAdmin(): never
{
    header('Location: /admin/', true, 303);
    exit;
}

$action = $_POST['action'] ?? '';
$useJson = $_SERVER['REQUEST_METHOD'] === 'POST' && !in_array($action, ['login', 'logout'], true);
$authenticated = false;
$configured = false;
$error = '';
try {
    $config = is_file(PRIVATE_DIR . 'config.php') ? require PRIVATE_DIR . 'config.php' : [];
    $hash = $config['password_hash'] ?? '';
    $configured = is_string($hash) && $hash !== '' && !empty(password_get_info($hash)['algo']);
    if ($configured) {
        ini_set('session.use_strict_mode', '1');
        ini_set('session.use_only_cookies', '1');
        ini_set('session.gc_maxlifetime', '7200');
        session_name('FILOADMIN');
        session_set_cookie_params(['path' => '/', 'secure' => true, 'httponly' => true, 'samesite' => 'Strict']);
        if (!session_start()) {
            throw new RuntimeException('Session unavailable');
        }
        $_SESSION['csrf'] ??= bin2hex(random_bytes(32));
        $signature = hash('sha256', $hash);
        $authenticated = ($_SESSION['expires'] ?? 0) > time()
            && hash_equals($signature, $_SESSION['signature'] ?? '');

        if ($_SERVER['REQUEST_METHOD'] === 'POST') {
            if (!hash_equals($_SESSION['csrf'], $_POST['csrf'] ?? '')) {
                throw new InvalidArgumentException('Обновите страницу для подтверждения запроса. Для фото проверьте размер загрузки.');
            }
            if ($action === 'logout') {
                $_SESSION = [];
                session_destroy();
                goToAdmin();
            }
            if ($action === 'login') {
                if (!verifyLogin($_POST['password'] ?? '', $hash)) {
                    throw new InvalidArgumentException('Неверный пароль.');
                }
                session_regenerate_id(true);
                $_SESSION = [
                    'signature' => $signature, 'csrf' => bin2hex(random_bytes(32)),
                    'expires' => time() + 7200,
                ];
                goToAdmin();
            }
            if (!$authenticated) {
                jsonResponse(['error' => 'Сессия истекла. Обновите страницу и войдите снова.'], 401);
            }
            $data = json_decode($_POST['data'] ?? '', true, 16, JSON_THROW_ON_ERROR);
            $result = modifyCatalog($action, $data, $_POST['revision'] ?? '');
            jsonResponse(['catalog' => $result, 'revision' => revision($result)]);
        }
        if ($authenticated) {
            $catalog = readCatalog();
            $initial = json_encode(['catalog' => $catalog, 'revision' => revision($catalog)], ENCODING);
        }
    } else {
        http_response_code(503);
        $error = 'Вход пока не настроен. Обратитесь к администратору сайта.';
    }
} catch (InvalidArgumentException $exception) {
    $error = $exception->getMessage();
    if ($useJson) {
        jsonResponse(['error' => $error], 422);
    }
} catch (Throwable $exception) {
    $error = 'Не удалось обработать запрос. Проверьте конфигурацию сервера и права на запись.';
    if ($useJson) {
        jsonResponse(['error' => $error], 500);
    }
    http_response_code(500);
}
?>
<!doctype html>
<html lang="ru">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Управление каталогом | Filó</title>
  <link rel="stylesheet" href="/admin-tokens.css">
  <link rel="stylesheet" href="/filo-admin.css">
</head>
<body>
  <header>
    <a class="brand" href="/">Filó</a>
    <a href="/catalog">Каталог</a>
    <?php if ($authenticated): ?>
      <form method="post">
        <input type="hidden" name="csrf" id="csrf" value="<?= $_SESSION['csrf'] ?>">
        <button type="submit" name="action" value="logout">Выйти</button>
      </form>
    <?php endif; ?>
  </header>
  <main>
    <?php if ($error !== ''): ?>
      <p class="error" role="alert"><?= htmlspecialchars($error, ENT_QUOTES, 'UTF-8') ?></p>
    <?php endif; ?>
    <?php if (isset($initial)): ?>
      <nav aria-label="Управление">
        <button data-tab="products">Товары</button>
        <button data-tab="categories">Категории</button>
        <button data-tab="settings">Настройки</button>
      </nav>
      <p id="status" role="status"></p>
      <section id="workspace"></section>
      <script id="catalog" type="application/json"><?= $initial ?></script>
      <script src="/filo-admin.js" defer></script>
    <?php elseif (!$authenticated && $configured && isset($_SESSION['csrf'])): ?>
      <form method="post" class="login panel">
        <h1>Кабинет Filó</h1>
        <input type="hidden" name="csrf" value="<?= $_SESSION['csrf'] ?>">
        <label>Пароль<input type="password" name="password" autocomplete="current-password" maxlength="256" required></label>
        <button type="submit" name="action" value="login" class="primary">Войти</button>
      </form>
    <?php endif; ?>
  </main>
</body>
</html>
