# Tele2Drive — русская локализация (неофициальный форк)

Это неофициальный форк [dimzfrantic/Tele2Drive](https://github.com/dimzfrantic/Tele2Drive)
(публичная сборка, основана на [Xerife TeleDisco](https://github.com/XerifeTech-code/xerife-teledisco)).
Интерфейс переведён на русский язык; логика, шифрование и дизайн — от автора оригинала.

## Отличия от оригинала

- **Весь интерфейс — на русском**: окно и вкладки («Диск», «Синхронизация», «Настройки», «Журнал»),
  вход (QR-код и телефон), настройки, шифрование, синхронизация, тосты, ошибки, журнал, меню трея,
  уведомление «свёрнуто в трей», диалоги, установщик.
- **Автообновление отключено.** Оригинал проверяет релизы `dimzfrantic/Tele2Drive` и предлагает
  скачать английскую сборку. Русский форк этого не делает: кнопка «Проверить обновления» сообщает,
  что обновления отключены. Обновления — вручную из этого форка.
- **Версия:** `0.11.1-ru.1` (на основе `v0.11.1`).
- Публичная сборка без встроенного ключа Telegram (как и оригинальная `dist:public`): при первом
  запуске нужен свой `api_id` и `api_hash` (my.telegram.org → API development tools). Если ключи уже
  были введены в оригинальном Tele2Drive Public, они сохраняются: данные лежат в той же папке
  `%APPDATA%\tele2drive-public`.
- Установщик ставит приложение в то же место (`%LOCALAPPDATA%\Programs\Tele2Drive Public`), с тем же
  `appId` и именем ярлыка `Tele2Drive Public` — сессия Telegram, ключи, индекс, пароль шифрования и
  настройки сохраняются.
- Русский установщик: NSIS-мастер (electron-builder) выбирает язык по системе; при необходимости язык
  можно сменить в самом мастере.

## Что не переводится

- Служебные имена и токены: `Tele2Drive`, `Telegram`, `WinFsp`, `rclone`, `api_id`, `api_hash`,
  `api_hash`-подсказки, WebDAV-методы/пути, имена файлов/папок пользователя, имена каналов и чатов
  Telegram, имена папок синхронизации (`Photos`, `Videos`, … — они же имена папок в канале).
- Значения конфигурации (`direto`/`cache`, `conectado`, `montado`, …) и ключи индекса/конфига — это
  логика; переводятся только показываемые подписи.
- Содержимое пользовательских файлов и сообщений Telegram.

## Сборка

Установщик собирается GitHub Actions: `.github/workflows/ru-build.yml`, артефакт
`tele2drive-ru-setup` (внутри `dist-public/Tele2Drive-Public-0.11.1-ru.1-setup.exe`).
Workflow не создаёт релизы и не требует прав на запись (`contents: read`).

Локально (Node.js 20+ и Windows):

```bash
npm install
npx electron-builder --win nsis --publish never --config build/public.config.js
```

`vendor/rclone.exe` (MIT) и `vendor/winfsp.msi` (GPLv3 с FLOSS-исключением) — те же бинарники, что
поставляет оригинал: rclone 1.72.x и WinFsp 2.2.26323. Их лицензии — `vendor/LICENSE-*.txt`.

## Лицензия

Как у оригинала: см. `LICENSE` и `LICENCA.txt`. Оригинал: © dimzfrantic, на основе Xerife TeleDisco
(© Xerife Tech). Русская локализация — неофициальная.
