# TV Launcher

Лаунчер для Android TV. Скачайте APK из [последнего выпуска](https://github.com/KazakovKirill/tv-launcher-releases/releases/latest).

Для перехода с версии 1.5.1 откройте «Все приложения» и выберите «Установить с телефона».
Передайте APK с телефона и подтвердите обновление в Android. Сохраните установленное приложение.

Начиная с версии 1.6.0 лаунчер сам проверяет обновления. Выберите режим в разделе «Настройки → О программе».
Некоторые устройства всегда запрашивают подтверждение установки.

## Проверка APK

Идентификатор приложения — `com.space17.tvlauncher`. Отпечаток SHA-256 сертификата Android

```
4ffcbdd298bd0abf9f4a4515780d121f1e999919dbe05a3e814c773af65abbf3
```

Команда Android SDK для проверки подписи — `apksigner verify --print-certs TV-Launcher-10.apk`.
Подставьте имя скачанного файла.

[Описание обновления](https://github.com/KazakovKirill/tv-launcher-releases/releases/latest/download/stable.json) подписано отдельным ключом RS256.
Этот репозиторий содержит файлы выпусков и код их проверки.
