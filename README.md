# MGU-SimpleDashboard

A native dashboard for BMW iDrive 7. Choose six readings from 41 options across six groups. Gear, transmission mode and battery voltage stay visible in the right column. The app reads vehicle data through the head unit, with no external adapter.

![MGU-SimpleDashboard on iDrive 7 in English, demo mode](previews/en/default.png)

## Download 0.8.1

Choose **one** USB archive. All four editions share the same application ID, version and tile configuration. MGU Store may not offer an update between languages at the same version.

| Language | Installer | Dashboard | Tile editor | Multi-value tiles |
| --- | --- | --- | --- | --- |
| Polski | [USB ZIP](https://github.com/miroslavs-ops/MGU-SimpleDashboard/releases/download/v0.8.1/MGU-SimpleDashboard-0.8.1-PL-USB.zip) | [Dashboard](previews/pl/default.png) | [Groups](previews/pl/groups.png) · [Fuel](previews/pl/fuel.png) · [Empty tile](previews/pl/empty.png) | [Cylinders and tyres](previews/pl/multi.png) |
| English | [USB ZIP](https://github.com/miroslavs-ops/MGU-SimpleDashboard/releases/download/v0.8.1/MGU-SimpleDashboard-0.8.1-EN-USB.zip) | [Dashboard](previews/en/default.png) | [Groups](previews/en/groups.png) · [Fuel](previews/en/fuel.png) · [Empty tile](previews/en/empty.png) | [Cylinders and tyres](previews/en/multi.png) |
| Deutsch | [USB ZIP](https://github.com/miroslavs-ops/MGU-SimpleDashboard/releases/download/v0.8.1/MGU-SimpleDashboard-0.8.1-DE-USB.zip) | [Dashboard](previews/de/default.png) | [Groups](previews/de/groups.png) · [Fuel](previews/de/fuel.png) · [Empty tile](previews/de/empty.png) | [Cylinders and tyres](previews/de/multi.png) |
| Русский | [USB ZIP](https://github.com/miroslavs-ops/MGU-SimpleDashboard/releases/download/v0.8.1/MGU-SimpleDashboard-0.8.1-RU-USB.zip) | [Dashboard](previews/ru/default.png) | [Groups](previews/ru/groups.png) · [Fuel](previews/ru/fuel.png) · [Empty tile](previews/ru/empty.png) | [Cylinders and tyres](previews/ru/multi.png) |

[Installation in PL, EN, DE and RU](https://github.com/miroslavs-ops/MGU-SimpleDashboard/releases/tag/v0.8.1) · [SHA-256 checksums](https://github.com/miroslavs-ops/MGU-SimpleDashboard/releases/download/v0.8.1/SHA256SUMS.txt) · [Polska instrukcja](docs/PL.md)

## Install and customise

1. Use an ID7 head unit with MGU Store and USB repository support. The app declares dependencies on `idrive7-renderd` 2.1.18 and `mgu-inputgate` 1.1.0. The Store supplies the SDK on the unit.
2. Extract one USB archive to an empty USB drive. Verify that `mgu-repo/local/catalog.json` and `mgu-repo/local/simple_dashboard@0.8.1.tgz` are both present.
3. While parked, open MGU Store, select USB and install or update MGU-SimpleDashboard.
4. Select a tile title or open **Tiles**, then choose a group and a reading. To move a reading, clear its current tile first. **+ Add** restores an empty tile. The app saves the layout locally.

![Tile groups](previews/en/groups.png)

## Telemetry and validation

The app prefers SOME/IP signals. Additional readings use the internal TASU interface with an allowlist of physical UDS ReadDataByIdentifier requests (0x22) to DME and EGS. The log shows data sources. Save report writes a local snapshot to `dashboard-report.json`. Demo mode uses synthetic data.

A tilde marks an estimated gear. With a forward gear and no programme signal, the app assumes D. Sport display percentage conversion defaults to 285 kW at 100%. Change it in settings if needed.

All four 0.8.1 editions passed offline interface, simulated telemetry and USB import tests. Availability of individual signals depends on the vehicle and software. These screenshots use demo data.

## Build from source

Use Python 3.10+ and Node.js 18+ with Git. From the project root, fetch the two upstream projects at the revisions used for this release.

~~~sh
git clone https://github.com/cauliflowermossgrape/idrive7-apps.git upstream
git -C upstream checkout 3ae40fb10404aff273bc52d1ecc1cc597ff6256a
git clone https://github.com/robertnisipeanu/mgu-store.git store-tools
git -C store-tools checkout 92f482bd0ddf83615a00745ebfff4c3c38d1611b
python languages.py
~~~

The build runs the tests and writes archives to `releases/0.8.1/`. For a single language, run e.g. `python languages.py pl`. Edit the Polish source in [apps/simple_dashboard](apps/simple_dashboard) and the [translation table](translations.tsv). [sources.js](sources.js) regenerates the data profile and signal helpers from M Vitals and Live Data.

## Credits

Built with [idrive7-apps](https://github.com/cauliflowermossgrape/idrive7-apps) and packaged using [MGU Store](https://github.com/robertnisipeanu/mgu-store). See [third-party notices and font licences](licenses). Independent project, unaffiliated with BMW.
