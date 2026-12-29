# Virtuelle CCU-Geräte über CCU-Jack

## Voraussetzungen
CCU-Jack auf OpenCCU, aktivierte virtuelle Geräte sowie einen lokal erreichbaren MQTT-Broker. Den Broker und seine Berechtigungen administrativ konfigurieren; keine ungeschützten Schreibzugriffe aus dem LAN zulassen.

1. OpenCCU-Matter starten und ein On/Off-Gerät über die Dashboard-Oberfläche anmelden.
2. Die Topics für den gewünschten Endpoint werden in der Geräteliste angezeigt. Beispiel einer synthetischen Adresse `m-demo/1`:
   - Befehl: `openccu-matter/m-demo/1/set`
   - Rückmeldung: `openccu-matter/m-demo/1/state`
   - Online: `openccu-matter/m-demo/1/online`
3. In CCU-Jack ein virtuelles Gerät mit Kanaltyp **MQTT-Schaltaktor mit Rückmeldung** anlegen.
4. CCU-Geräteposteingang öffnen, Gerät übernehmen und Einstellungen setzen:

| Parameter | Beispielwert |
|---|---|
| COMMAND_TOPIC | openccu-matter/m-demo/1/set |
| RETAIN | Aus |
| ON_PAYLOAD | true |
| OFF_PAYLOAD | false |
| FEEDBACK_TOPIC | openccu-matter/m-demo/1/state |
| MATCHER | EXACT |
| ON_PATTERN | true |
| OFF_PATTERN | false |

5. Über die CCU-WebUI schalten und tatsächliche Rückmeldung abwarten. Einen Zentralenprogramm-Test durchführen.
6. Optional einen weiteren virtuellen *binären Empfänger* in CCU-Jack für `online` konfigurieren (true/false; erst im realen CCU-Jack prüfen).

## Status und Fehler

- Statusmeldung wird bei Verbindungsabbruch gelöscht (retained) und `online=false` publiziert, falls Broker verbunden.
- Bei abruptem Prozessabbruch meldet MQTT Last Will `openccu-matter/controller/online=false`. Einzelne retained Endpoint-Werte können dann veraltet sein. CCU-Jack kann den vorherigen STATE-Wert weiterhin anzeigen. Programme mit sicherheitsrelevanten Folgen dürfen sich in dieser Alpha nicht allein auf STATE verlassen.
- Nur nicht-retained Befehle senden. Retained Wiederholungen beim Abonnieren werden abgelehnt; ein während bestehendem Abonnement neu veröffentlichter retained Befehl kann bei MQTT 3.1.1 als normale Live-Nachricht zugestellt werden.
- CCU-Jack-registrierte Kanäle bleiben nach Matter-Decommissioning bestehen und müssen separat in der CCU entfernt werden.
- Die konkrete Geräteanzeige, Datenpunktkonfiguration und Programmfähigkeit müssen noch mit der tatsächlichen CCU-Jack-Version geprüft werden.

Der Adapter verwendet den dokumentierten CCU-Jack-Kanaltyp; er emuliert keine Homematic-Hardware und greift nicht direkt in ReGaHss ein.
