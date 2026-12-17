# БСС МТКП в Telegram

`/telegram` — отдельный компактный каталог: поиск, курс, предмет, ссылка на Ирмис и переходы на обычные страницы материалов. Сам экран не включает меню, профиль и аналитику, не загружает Telegram SDK, не запрашивает данные Telegram и не связывает Telegram с аккаунтом БСС. На обычных страницах действуют их собственные настройки.

## Сначала запустить сайт

1. Выбрать рабочий HTTPS-хост с настроенным БСС (в том числе БД). Старый адрес не считать рабочим, пока каталог и открытие материала не проверены. У ветки `bss-telegram` автоматический деплой Vercel отключён.
2. Проверить `https://<ваш-хост>/telegram` с телефона и убедиться, что загружаются материалы и Ирмис. Цель V1 — нативный Telegram WebView. Telegram Web в браузере может пытаться загрузить сайт во фрейме; `X-Frame-Options: DENY` намеренно сохранён, работа во фрейме не поддерживается.
3. В официальном [@BotFather](https://t.me/BotFather) создать отдельного бота (`/newbot`), затем настроить кнопку меню (`/setmenubutton`, название «Открыть каталог» и адрес выше). Если нужна только кнопка запуска, webhook не нужен.

## Ответ на /start (необязательно)

На сервере задать `TELEGRAM_MINI_APP_URL` (ровно `https://<ваш-хост>/telegram`, без параметров) и `TELEGRAM_WEBHOOK_SECRET` (отдельный случайный секрет, например 32 случайных байта в hex, через секреты хостинга). Без обоих значений endpoint не принимает команды. Токен бота **не** хранить на сервере приложения, в репозитории, чатах, логах или истории команд.

После настройки сервера зарегистрировать webhook для нового бота локально. Этот пример запускается в интерактивном терминале, не помещает токен в аргументы процесса и не выводит адрес запроса. Ввести тот же секрет, что на сервере:

```sh
python3 - <<'PY'
from getpass import getpass
import json, re
from urllib.parse import urlsplit
from urllib.request import Request, urlopen

token = getpass("BotFather token: ")
secret = getpass("Server webhook secret: ")
url = getpass("Webhook URL (https://<host>/api/telegram/webhook): ").strip()
parsed = urlsplit(url)
if (parsed.scheme != "https" or not parsed.hostname or parsed.username or parsed.password
    or parsed.path != "/api/telegram/webhook" or parsed.query or parsed.fragment
    or not re.fullmatch(r"[0-9]+:[A-Za-z0-9_-]+", token)
    or not re.fullmatch(r"[A-Za-z0-9_-]{32,256}", secret)):
    raise SystemExit("Incorrect URL, token or secret format")
body = json.dumps({"url": url, "secret_token": secret, "allowed_updates": ["message"]}).encode()
try:
    with urlopen(Request("https://api.telegram.org/bot" + token + "/setWebhook",
                         data=body, headers={"Content-Type": "application/json"}), timeout=15) as result:
        ok = json.load(result).get("ok") is True
except Exception:
    ok = False
if not ok:
    raise SystemExit("Registration not confirmed; check host, endpoint and bot settings")
print("Webhook registered")
PY
```

После регистрации открыть личный чат с ботом и отправить точную команду `/start`. Бот ответит кнопкой «Открыть каталог». На группы, пересланные сообщения и другие команды не отвечает. Webhook использует [ответ с методом Bot API](https://core.telegram.org/bots/api#making-requests-when-getting-updates) и [кнопку Mini App](https://core.telegram.org/bots/webapps#inline-button-mini-apps); приложение не делает собственных запросов к Bot API. Telegram не сообщает результат отправки такого ответа. Нет хранения обновлений или ID и дедупликации: если Telegram повторно доставит обновление, возможна повторная кнопка. Не включать журналирование тел/заголовков запросов на хостинге. Если webhook больше не нужен, удалить его через Bot API `deleteWebhook` и удалить секрет на хостинге. Кнопка меню продолжит работать.

## Локальная проверка

`node --test tests/telegramWebhook.test.mjs` не обращается к Telegram и использует только синтетические данные. Опциональный тест Chromium: `python tests/telegramBrowser.py` (нужен Python Playwright, Chromium и локальный Next на порту 3194; другой локальный адрес задаётся в `BSS_QA_ORIGIN`). Для ручной проверки открыть `/telegram` на локальном сервере. Реальную доставку webhook и Telegram WebView проверить после настройки рабочего хоста и бота.
