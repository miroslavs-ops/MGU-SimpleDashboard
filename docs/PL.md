# MGU-SimpleDashboard 0.8.1

Natywna aplikacja OAP/RHMI dla iDrive 7. Wersję 0.8.1 sprawdzono w testach offline.

![Podgląd demonstracyjny](../previews/pl/default.png)

## Instalacja z USB

1. Rozpakuj MGU-SimpleDashboard-0.8.1-PL-USB.zip do katalogu głównego pendrive’a. Ścieżka powinna wyglądać jak mgu-repo/local/catalog.json. Obok musi leżeć simple_dashboard@0.8.1.tgz. Jeżeli masz już katalog local z innymi aplikacjami, użyj osobnego pendrive’a.
2. Na postoju podłącz pendrive i otwórz MGU Store. W Sources wybierz USB lub All sources. Znajdź MGU-SimpleDashboard i wybierz Install lub Update.
3. Katalog deklaruje zależności aplikacji, idrive7-renderd od 2.1.18 i mgu-inputgate od 1.1.0. Nie są dołączone do ZIP. Jeśli brakuje komponentów, Store potrzebuje dostępu do ich źródeł. Jeśli wyświetli prośbę o restart jednostki, wykonaj go po zakończeniu instalacji.
4. Uruchom aplikację. Demo jest domyślnie wyłączone. W ustawieniach można je włączyć, a także zmienić motyw, układ ekranu, renderer, stabilizację S/M i kalibrację mocy. Część wspólnych elementów interfejsu zestawu idrive7-apps pozostaje po angielsku.

Pakiet przeznaczony jest do MGU Store z obsługą katalogu USB schema 2 i lokalnego generowania oap-sdk. Store pobiera SDK z fabrycznej aplikacji na jednostce. Plik .mgu w dist również nie zawiera SDK. Do instalacji używaj katalogu USB. Szczegóły opisują [zasady pakowania](https://github.com/robertnisipeanu/mgu-store/blob/92f482bd0ddf83615a00745ebfff4c3c38d1611b/docs/PUBLISHING.md) i [instrukcja Store](https://github.com/robertnisipeanu/mgu-store#offline-usb-stick).

## Edycja sześciu kafelków

Domyślnie widzisz układ 0.7.0. Na postoju w pełnoekranowym rendererze GPU z obsługą dotyku dotknij nazwy lub zaznacz ją pokrętłem i zatwierdź. Wybierz grupę, potem parametr. Liczba obok grupy oznacza wolne pozycje. Parametry już na ekranie są ukryte. Wróć lub Zamknij zachowuje dotychczasowe przypisanie.

![Grupy](../previews/pl/groups.png)
![Paliwo](../previews/pl/fuel.png)

Wyczyść usuwa wskazanie i skalę. Żeby przenieść odczyt, wyczyść jego dotychczasowy kafelek i przypisz zwolniony parametr w innym miejscu. Puste pole z napisem + Dodaj można zostawić. Logo, bieg i napięcie są stałe. Po zmianie aplikacja zapisuje sześć przypisań w tiles.json w katalogu danych. Ustawienie Przywróć układ domyślny od razu przywraca sześć początkowych parametrów.

Przy renderowaniu programowym lub w widoku standardowym wybierz Kafelki na pasku, następnie numer kafelka. Użyj przycisków Dalej, Poprzedni, Wybierz i Wróć. Układ jest numerowany rzędami od lewej.

![Układ alternatywny](../previews/pl/multi.png)

Wskaźniki wielowartościowe pokazują sześć cylindrów lub koła w kolejności lewy przód, prawy przód, lewy tył, prawy tył. W menu widoczna jest liczba dostępnych odczytów w zestawie. Górny pasek liczy tylko zajęte pola oraz bieg i napięcie. Na potrzeby podglądu menu aplikacja odczytuje także parametry otwartej grupy.

## Telemetria 0.8.1

Pierwszeństwo mają sygnały SOME/IP. Uzupełniają je wewnętrzne odczyty przez TASU i ReadOnlyDiag. Aplikacja dopuszcza wyłącznie UDS ReadDataByIdentifier (0x22) dla par adresu i identyfikatora z profile.js. Adresy fizyczne to DME 0x12 i EGS 0x18. Nie ma połączenia z adapterem, usług 01 i 06, zmiany sesji ani zapisu do sterowników. Część DID z serii F4xx i F6xx udostępnia standardowe dane diagnostyczne. W demo i po ukryciu widoku aplikacja nie zleca kolejnych odczytów. Zabezpieczenie przed wybudzaniem pochodzi z zestawu idrive7-apps.

| Wskazanie | Źródło i warunki |
|---|---|
| Bieg i tryb | VehicleInformation.statusGearboxDrive, DataPowerTrain2, wskazania zestawu wskaźników i MDrive.dataDisplayGearbox. Tylda oznacza oszacowanie biegu z prędkości i obrotów. Przy jeździe do przodu bez sygnału programu aplikacja przyjmuje D i zaznacza to w dzienniku. Opcjonalna stabilizacja wymaga 2 s stałego M. |
| Obroty i temperatury silnika | CDS, dodatkowo F45C dla oleju. |
| Olej skrzyni | BasicDataSet po potwierdzeniu zmiany, w razie potrzeby EGS 6000 lub DA12 po zmianie wartości. |
| Doładowanie | FES albo ciśnienie z DME pomniejszone o ciśnienie otoczenia. Pierwsze potwierdzenie źródła wymaga zmiany o 0,03 bar. |
| Moc | FES w kW, wskazanie procentowe lub obliczenie z momentu i obrotów. Skala procentowa domyślnie zakłada 285 kW przy 100%. Można ją zmienić w ustawieniach. |
| Napięcie i wypadanie zapłonów | DME 5853 oraz F6A2–F6A7, rekord 0C. Brak rekordu pozostawia puste wskazanie. |
| Pozostałe | Mapowania i przeliczniki z M Vitals i Live Data. AFR przyjmuje 14,7 dla lambda 1. Dostępność zależy od samochodu. |

## Kontrola po instalacji

Sprawdź na postoju zapisany układ, napięcie i temperatury. Zakładka Dziennik wskazuje źródła, wartości i błędy. Przy braku odpowiedzi widać planowane źródło. Przycisk Zapisz raport nadpisuje lokalny dashboard-report.json z migawką danych, źródłami, odpowiedziami i statystykami. Plik pozostaje na jednostce. Podczas pierwszej weryfikacji warto porównać tryb z zestawem wskaźników oraz jednostki TPMS z ustawieniami samochodu.


