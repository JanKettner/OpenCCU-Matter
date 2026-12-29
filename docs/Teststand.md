# Teststand — 29.12.2026
Version 0.1.0-alpha.1

Getestet auf Entwicklungsumgebung Linux x64, Node.js v24.24.0, TypeScript 5.9.3, Matter.js 0.18.2.

| Prüfung | Ergebnis |
|---|---|
| TypeScript-Kompilierung | Bestanden |
| API: Auth, Übersicht, Schreiben, Anmelden/Entfernen im Simulator | Bestanden |
| QR-Text-/manueller Code: Format | Bestanden |
| Geräteadresse und Topic-Validierung | Bestanden |
| MQTT: Befehlsschema und retained Replay | Bestanden |
| MQTT: echter lokaler Aedes-Broker mit simuliertem Matter-Backend | Bestanden |
| Geräte-Simulator: mehrere Endpunkte, Offline, Entfernen | Bestanden |
| JavaScript-Syntax der Oberfläche | Bestanden |
| POSIX-/Bash-Syntax der Add-on-Skripte | Bestanden |
| Node-/Krypto-/Matter-Import + IPv6-Socket | Bestanden |
| IPv6-Schnittstellenabfrage / mDNS im Entwicklungscontainer | Blockiert (uv_interface_addresses: EPERM) |
| Echte Matter-Anmeldung, ARMv7l/ARM64 und CCU3/OpenCCU | Offen |
| Paket-Workflow und reale CCU-Installation/Update/Deinstallation | Offen |

Die sechs automatisierten Node-Tests liefen fehlerfrei. Der MQTT-Integrationstest verwendet einen echten lokalen MQTT-Broker, jedoch ein simuliertes Matter-Gerät. Eine echte Controller-Instanziierung im Entwicklungscontainer scheiterte beim mDNS-Dienst, da die Umgebung die Netzwerkschnittstellenabfrage verweigert. Kein Ersatz für die Hardware-Abnahme.

**Freigabestatus: Quellcode-Alpha, nicht für Produktivbetrieb.** 
