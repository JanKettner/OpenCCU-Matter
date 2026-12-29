# Hardware- und Firmware-Preflight — OpenCCU auf CCU3

## 1. Diagnose per SSH
In OpenCCU SSH aktivieren und mit einem sicheren, lokal erreichbaren SSH-Zugang verbinden. Keine Zugangsdaten veröffentlichen. Diese Befehle lesen nur Systeminformationen:

```sh
uname -a
uname -m
cat /etc/os-release
cat /boot/VERSION 2>/dev/null || true
getconf LONG_BIT 2>/dev/null || true
ldd --version 2>&1 | head -5
ls -l /lib/ld-linux* /lib/libc.so* 2>/dev/null
free -m
df -h /usr/local /tmp
ip -6 addr
ip -6 route
```

Prüfen:
- armv7l (32 Bit) oder aarch64 (64 Bit), tatsächlicher Userspace.
- libc/Loader ABI mit aktuellem Node-22-Binary. Es gibt keine Garantie, dass offizielle Node-Binaries auf der Embedded-Distribution starten. Falls nötig ist ein Build für die **konkrete OpenCCU-Toolchain** erforderlich.
- Ausreichend freier Flash für ausgepacktes Paket, laufende Installation und Rückrollkopie.
- Native IPv6-Unterstützung auf der LAN-Schnittstelle sowie mDNS-Pakete und Erreichbarkeit von Matter-Geräten; VPN/VLAN-Trennung darf die Discovery nicht unterbrechen.

## 2. Experimenteller Pakettest (nicht produktiv)
Vorab ein vollständiges CCU-Backup erstellen. Eine Prüfsumme des experimental Tarballs vergleichen und auf dem Ziel die ABI testen. Die Paketierung/Installationsroutine selbst ist noch ungetestet auf echter CCU3, daher zunächst auf einer Test-OpenCCU verwenden.

Installer läuft nur bei übereinstimmender Architektur und erfolgreichem Runtime-Preflight. Er legt keine Firewallfreigabe an und ändert keine OpenCCU-Systemdateien außerhalb der vorgesehenen Add-on-Datenpfade. Der Dienst bleibt nach Erstinstallation ausgeschaltet.

Installationspfade:
- Versionierte Anwendungsdateien: `/usr/local/addons/openccu-matter`
- Persistente Konfiguration/Fabric: `/usr/local/etc/config/openccu-matter/`
- rc.d: `/usr/local/etc/config/rc.d/openccu-matter`
- Log: `/var/log/openccu-matter.log`

Erst nach Prüfung, Setzen geeigneter MQTT-Zugangsdaten und bewusstem Aktivieren in `settings.env` (`OPENCCU_MATTER_ENABLED=1`) starten:

```sh
/usr/local/etc/config/rc.d/openccu-matter start
/usr/local/etc/config/rc.d/openccu-matter status
```

WebUI-Zugriff vom PC über SSH-Tunnel (Port 8765 bleibt aus dem LAN unerreichbar):

```sh
ssh -N -L 8765:127.0.0.1:8765 root@<CCU-IP>
```

Dann im lokalen Browser http://127.0.0.1:8765 öffnen. Token auf CCU selbst lesen (`/usr/local/etc/config/openccu-matter/data/api-token`), nicht in Chat/Logs einfügen. Deinstallation stoppt den Dienst und entfernt Programmdaten, behält Fabric und Konfiguration absichtlich. Für endgültige Entfernung vorher Geräte decommissionen, CCU-Jack-Kanäle löschen und erst dann sensible Persistenz gezielt entfernen.

## 3. Abnahmeplan
| Test | Erwartung |
|---|---|
| Architektur/ABI | gebündeltes Node startet |
| Preflight | IPv6-Socket, nicht-loopback IPv6 und Matter-Import verfügbar |
| Ressourcen | keine OOM-Probleme, ausreichend Flash |
| Commissioning | Gerät erscheint im Dashboard |
| Schalten | EIN/AUS am Gerät und korrekte Rückmeldung |
| Geräte-Taster | Statusänderung meldet sich ohne CCU-Befehl |
| CCU-Jack | virtuelles Gerät erscheint, lässt sich per WebUI / Programm schalten |
| Offline-Fall | kein Befehl an Offline-Gerät, Online-Topic false |
| Neustart | Fabric bleibt erhalten, Geräte verbinden sich erneut |
| Update | Konfiguration/Fabric bleiben unverändert |
| Decommissioning | nur erreichbares Gerät aus Controller-Fabric entfernt |
| Deinstallation | keine laufenden Prozesse, Firmwarefunktionen unberührt |
| Messung | RAM, CPU, Startzeit, Schaltlatenz und Flashverbrauch notieren |

Bis alle Tests bestanden sind, ist das Add-on nicht für Dauerbetrieb oder kritische Steuerungen freigegeben.
