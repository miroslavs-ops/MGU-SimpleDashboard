# MGU-SimpleDashboard 0.8.1 for BMW iDrive 7

Choose **one** USB package. PL, EN, DE and RU are language variants of the same app, with the same package ID and version. The language is fixed at build time. MGU Store may not offer an update between variants of the same version.

- Six configurable tiles and 41 readings in six groups
- Fixed gear and voltage displays, saved layouts, demo mode and a local diagnostic report
- Native SOME/IP signals and read-only UDS requests through the head unit, using [idrive7-apps](https://github.com/cauliflowermossgrape/idrive7-apps)

## Polski

Rozpakuj archiwum PL do katalogu głównego pendrive’a. W katalogu `mgu-repo/local/` powinny znaleźć się pliki `catalog.json` i `simple_dashboard@0.8.1.tgz`. Na postoju otwórz MGU Store, wybierz USB i zainstaluj lub zaktualizuj MGU-SimpleDashboard.

## English

Extract the EN ZIP to the root of a USB drive. Check that `mgu-repo/local/catalog.json` and `simple_dashboard@0.8.1.tgz` are in the same folder. While parked, open MGU Store, select USB and install or update MGU-SimpleDashboard.

## Deutsch

Entpacke das DE-Archiv ins Stammverzeichnis eines USB-Sticks. Die Dateien `catalog.json` und `simple_dashboard@0.8.1.tgz` müssen zusammen unter `mgu-repo/local/` liegen. Öffne bei stehendem Fahrzeug den MGU Store, wähle USB und installiere oder aktualisiere MGU-SimpleDashboard.

## Русский

Распакуйте архив RU в корневой каталог USB-накопителя. Файлы `catalog.json` и `simple_dashboard@0.8.1.tgz` должны находиться в папке `mgu-repo/local/`. На стоянке откройте MGU Store, выберите USB и установите или обновите MGU-SimpleDashboard.

## Requirements and testing

Requires MGU Store with USB repository support, idrive7-renderd 2.1.18 and mgu-inputgate 1.1.0. Dependencies are not bundled. The four 0.8.1 builds passed offline GUI, simulated telemetry and repository import tests. Availability of individual readings depends on the vehicle and software version.
