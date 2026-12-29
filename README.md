# OpenCCU-Matter
**v0.1.0-alpha.1 · Experimenteller Matter-Controller für originale CCU3-Hardware mit OpenCCU**

Dieses Add-on ist ein **Entwicklungsprototyp**, kein freigegebenes oder CSA-zertifiziertes Produkt. Es importiert Matter-Geräte in die OpenCCU-Umgebung; es exportiert keine Homematic-Geräte nach Matter.

## Architektur und Funktionsumfang

```mermaid
flowchart LR
  A[Matter Steckdose / Leuchte] <-->|IPv6 / Matter| B[Matter.js Controller]
  B <--> C[Endpoint Mapping]
  C <--> D[Lokaler MQTT Broker / CCU-Jack]
  D <--> E[Virtuelles CCU-Gerät mit Rückmeldung]
  E <--> F[OpenCCU WebUI / Zentralenprogramme]
  C <--> G[Lokale Diagnose-WebUI / API]
```

- Matter.js 0.18.2 (neue `@matter/main` Controller-API), TypeScript, Node.js >=22.13.
- Geräte-Commissioning über vorhandenen Matter-IP-Netzzugang und manuellen oder QR-Text-Code.
- On/Off-Endpunkte (Cluster 0x0006): Schaltbefehle und tatsächliche Statusrückmeldung aus dem Matter-Client-Cache.
- Persistente Fabric, lokaler Gerätebestand, Decommissioning erreichbarer Geräte.
- MQTT-Brücke mit getrennten Befehls-, Status- und Online-Topics.
- Authentifizierte, ausschließlich über Loopback erreichbare Diagnose-WebUI/API.
- Arbeitssparende erste Integration über [CCU-Jack](https://github.com/mdzio/ccu-jack): virtuelle Geräte werden **manuell** angelegt, anschließend in Programmen wie andere CCU-Geräte verwendbar.
- Keine automatische Registrierung in ReGaHss, keine native Add-on-WebUI-Schaltfläche und keine interne Firmwareänderung in dieser Version.

### Nicht im Alpha-Umfang

BLE-Provisionierung unkonfigurierter Wi-Fi-Geräte, Wi-Fi-Zugangsdatenprovisionierung, Thread-Provisionierung, Dimmer/Farbe/Sensoren, automatisches Anlegen von CCU-Jack-Kanälen, Firmwareupdates von Matter-Geräten und zertifizierte Interoperabilität. Manche Geräte benötigen initial BLE; diese lassen sich ggf. zuerst mit einem anderen Matter-Controller ins Netz aufnehmen und per Multi-Admin ein neues Pairing-Fenster öffnen. Ob das mit dem konkreten Gerät funktioniert, muss geprüft werden.

## Lokal ausprobieren (keine echte Gerätesteuerung)

Node.js 22.13+ (empfohlen: aktuelle gepatchte Version von 22.x), npm, Git:

```bash
npm ci --ignore-scripts
npm test
npm run simulate
```

Browser: **http://127.0.0.1:8765**. Das Token in `data/simulator/api-token` in die Oberfläche kopieren (`cat data/simulator/api-token`). Es werden zwei ausdrücklich als simuliert bezeichnete Endpunkte angelegt. Schalten, Anmelden (nur synthetisch) und Trennen sind testbar. Standardmäßig ist MQTT im Simulator abgeschaltet.

## Echter Matter-Controller auf einem Entwicklungssystem

```bash
npm run build
npm run check
OPENCCU_MATTER_DATA=./data/controller npm start
```

Voraussetzungen: funktionierendes lokales IPv6 und Multicast/mDNS, ein bereits IP-erreichbares Matter-Gerät im Pairing-Modus und optional ein lokaler MQTT-Broker. Standard-Broker ist `mqtt://127.0.0.1:1883`. Für Betrieb ohne Broker die Variable `OPENCCU_MATTER_MQTT=''` setzen. Es findet kein ausgehender Cloud-Zugriff durch die Anwendung statt. Der Aufbau der Fabric und die Kommunikation mit echten Geräten sind **noch nicht im Feld getestet**.

Die separate Datei [CCU-Jack-Anbindung](docs/CCU-Jack.md) beschreibt die virtuellen Geräte und Schalt-Rückmeldung.

## Originale CCU3 mit OpenCCU

**Nicht blind installieren.** Zuerst [Hardware-Preflight](docs/CCU3-Preflight.md) ausführen. Die CPU kann 64 Bit unterstützen, die tatsächlich installierte Firmware kann dennoch ARMv7 verwenden. Node.js-Binary, libc-/Kernel-ABI, RAM/Flash und IPv6/mDNS müssen auf der installierten Firmware zusammenpassen. Das Projekt ist auf der CPU der CCU3 noch nicht erprobt.

Der GitHub-Workflow `Build experimental CCU add-on` ist **manuell** startbar. Er erzeugt getrennte ARMv7l-/ARM64-Tarballs aus der aktuellen Node-22-LTS-Version mit Prüfsummenprüfung des Node-Downloads und der gepackten Dateien. Die Paketierungsroutine ist ein Entwurf, kein Hardware-Freigabenachweis. Sie stoppt, falls die auf dem Host installierten Abhängigkeiten native Module enthalten oder das offizielle Target-Binary nicht verfügbar ist.

Lokale Erstellung auf einem Linux-Build-Host mit Node 22.x, curl, tar und sha256sum:

```bash
./scripts/package-addon.sh armv7l
# oder, nach bestätigter 64-Bit-Firmware:
./scripts/package-addon.sh arm64
```

Der Installer prüft Architektur, tatsächliche Ausführbarkeit des mitgelieferten Node.js und IPv6 vor Änderungen. Bei der Erstinstallation bleibt der Controller absichtlich deaktiviert. Aktivierung erst nach geprüftem Zielsystem; siehe Preflight. Eine Installation/Deinstallation ist in dieser Alpha noch nicht auf CCU3 verifiziert.

## API (nur Loopback)

`Authorization: Bearer <Token aus api-token>`, JSON für Schreibanfragen.

| Methode | Pfad | Daten |
|---|---|---|
| GET | /api/status | Geräte, Status und MQTT-Topics |
| POST | /api/commission | `{"code":"Matter-Einrichtungscode"}` |
| PUT | /api/nodes/:id/:endpoint/state | `{"state":true}` |
| DELETE | /api/nodes/:id | gesamtes Gerät aus eigener Fabric entfernen |

Schaltbefehle werden nur bei verbundenem Gerät angenommen, der Zustand wird nicht optimistisch geändert. Ein erfolgreich abgeschickter Befehl ist noch keine Statusbestätigung. Bei längeren Commissioningvorgängen (bis mehrere Minuten) Browser geöffnet lassen.

## Tests und Status

- TypeScript-Kompilierung, API-Tests, Simulations- und Topic-Validierung.
- MQTT-Integrationstest: echter lokaler MQTT-Broker, simulierter Matter-Endpunkt, Schalten und Statusrückmeldung.
- Preflight testet das Laden des Matter-Stacks, Krypto, IPv6-Socket und eine nicht-lokale IPv6-Schnittstelle.
- Kein Test mit einem physischen Matter-Gerät, kein ARM-/OpenCCU-Hardwaretest.
- Sicherheitsrelevant: Nur vertrauenswürdige Broker-Clients dürfen die `openccu-matter/+/+/set`-Topics beschreiben. Keine MQTT- oder HTTP-Ports im Internet veröffentlichen. Matter-Fabric und API-Token nicht teilen oder einchecken. Entfernen eines Gerätes erfordert erreichbares Gerät; bei Offline-Geräten zunächst wieder erreichbar machen.

## Quellen und Lizenz

Eigenständiges Projekt, MIT-Lizenz für den Projektcode; Bibliotheken unter ihren jeweiligen Lizenzen (insbesondere Apache-2.0 für Matter.js). Die Komponenten sind nicht Bestandteil von OpenCCU, CCU-Jack oder der CSA.

- [Matter.js Controller-On/Off-Beispiel](https://github.com/matter-js/matter.js/tree/main/examples/control-onoff)
- [Matter.js API](https://github.com/matter-js/matter.js)
- [CCU-Jack: virtuelle Geräte](https://github.com/mdzio/ccu-jack/wiki/Virtuelle-Ger%C3%A4te)
- [OpenCCU Add-on Howto: Paketierung](https://github.com/homematic-community/ccu-addon-howto/blob/master/docs/02-package-and-install.md)
