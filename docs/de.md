# Ecoforest

Verbinde deinen **Ecoforest** Pelletofen oder Kamineinsatz mit Gladys, über sein WLAN-Modul in
deinem lokalen Netzwerk, wie es die App Ecoforest Home tut: ohne Cloud.

> **Ohne die Hardware entwickelt: Rückmeldungen willkommen.** Die Integration spricht mit dem
> Modul wie die Bibliothek `pyecoforest` und die Home-Assistant-Integration und wird gegen ein
> simuliertes Modul getestet, das aus den Antworten eines echten Cordoba Glass gebaut ist. Erzähl
> uns im Gladys-Forum, wie sie sich mit deinem Ofen verhält.

## Was du bekommst

Ein Gerät pro Ofen:

- **Ein/Aus** des Ofens;
- **Leistungsstufe** (1 bis 9) und **Solltemperatur**, der Sollwert, dem der Ofen je nach
  Betriebsart folgt;
- **Raumtemperatur**, **Abgastemperatur**, Temperatur des NTC-Fühlers und der Steuerplatine;
- **Zustand**: aus, Zündung, Vorheizen, heizt, Abschalten, Standby, Alarm;
- **Betriebsart** (Leistung, Temperatur, Notbetrieb) und **Alarm** (keine Pellets,
  Luftunterdruck, Platine überhitzt oder der Code eines anderen Alarms);
- Luftunterdruck, Betriebsstunden, Anzahl der Zündungen, online oder nicht.

## Voraussetzungen

- Gladys 5.2.0 oder neuer.
- Ein Ecoforest-Ofen mit seinem WLAN-Modul (dem, das die App Ecoforest Home nutzt), im selben
  lokalen Netzwerk wie Gladys, mit einer **festen IP-Adresse** (DHCP-Reservierung im Router).
- Seine **Seriennummer** und die **ersten 8 Zeichen seines WLAN-Passworts**, beides auf dem Etikett
  des Moduls.

## Konfiguration

| Einstellung                 | Was du eingibst                                                                    |
| --------------------------- | ---------------------------------------------------------------------------------- |
| Adresse des Ofens           | Die IP-Adresse des Moduls, z. B. `192.0.2.10`. HTTPS und Port 8000 sind Standard.  |
| Benutzername (Seriennummer) | Die Seriennummer des Ofens.                                                        |
| Passwort                    | Die ersten 8 Zeichen des WLAN-Passworts auf dem Etikett.                           |
| Aktualisierungsintervall    | 10 s bis 1 min (standardmäßig 30 s). Jede Abfrage sind drei Anfragen an das Modul. |
| Befehle erlauben            | Standardmäßig aus: siehe unten.                                                    |
| Sprache der Funktionsnamen  | Namen der Funktionen eines neuen Ofens und Sprache seiner Texte.                   |

Speichere und nutze dann **Verbindung testen**: Die Aktion zeigt Modell und Seriennummer des Ofens oder
den Grund, warum er nicht antwortet. Der Ofen erscheint danach im Tab **Entdecken**: Füge ihn hinzu.

## Befehle

Solange **Befehle erlauben** aus ist, liest Gladys den Ofen nur: Ein/Aus, Leistungsstufe und
Solltemperatur lehnen jede Änderung ab, in Rot. Ist es an, lassen sie sich über das Gerät, das
Widget und Szenen einstellen. Auch die allgemeinen Schalterbefehle des Kerns („Schalter ein/aus“ in
einer Szene oder im Chat) erreichen dann den Ofen. Das Widget fragt vor dem Ein- oder Ausschalten
nach. Ein Befehl wird nicht gesendet, wenn das Modul mit einer anderen Anfrage beschäftigt bleibt:
Versuche es ein paar Sekunden später erneut.

Ein Pelletofen ist keine Lampe: Zum Zünden braucht er einen sauberen Brenner und Pellets im Tank,
und vielleicht ist niemand zu Hause, der ihn beaufsichtigt. Erlaube die Befehle nur, wenn du
akzeptierst, dass eine Szene oder ein falscher Tipp den Ofen zündet oder stoppt.

Die Leistungsstufe geht von 1 bis 9, die Solltemperatur von 5 bis 35 °C (auf ein halbes Grad
gerundet; im Widget-Formular nur ganze Grad). Der Ofen folgt nur dem Sollwert seiner aktuellen Betriebsart, gewählt am Ofen oder in
der Ecoforest-App.

## Szenen

Auslöser:

- **Ecoforest: Alarm**: Der Ofen hat einen Alarm ausgelöst. Filter nach Ofen und Alarmart (keine
  Pellets, Luftunterdruck, Platine überhitzt, anderer). Variablen: Name des Ofens, Alarm,
  Alarmcode.
- **Ecoforest: Zustand geändert**: Der Ofen ist in einen anderen Zustand gewechselt. Filter nach
  Ofen und neuem Zustand, z. B. „heizt“, um zu wissen, dass der Raum warm wird, „aus“ oder
  „Standby“. Variablen: Name des Ofens, neuer Zustand.

Keiner löst beim Start der Integration aus, noch wenn der Ofen nach einer Unterbrechung wieder
antwortet: Ein Ofen, der beim Start schon im Alarm ist, sendet kein Ereignis.

Aktion **Ecoforest-Ofenbefehl** (braucht „Befehle erlauben“): einschalten, auf Wunsch zuerst mit
Leistungsstufe, oder ausschalten (die Stufe wird dann ignoriert). Die Aktion schlägt in Rot fehl, wenn der Ofen ablehnt oder nicht antwortet.

## Dashboard

Das Widget **Ecoforest** zeigt die Raumtemperatur, den Sollwert der aktuellen Betriebsart
(Leistungsstufe oder Solltemperatur), die Abgastemperatur, dann Zustand, Modus und Alarm. Mit
erlaubten Befehlen kommen **Einschalten**, **Ausschalten** und eine Taste hinzu, die ein Formular
für den Sollwert öffnet. Die Einstellung **Ausblenden** entfernt den Zustandsblock, die
Ein/Aus-Tasten oder die Sollwert-Taste.

## Grenzen

- Ohne die Hardware entwickelt: Sicher bekannt sind nur die Antworten des Cordoba Glass. Ein
  anderes Modell kann seine Werte anders benennen oder kodieren; sag es uns.
- Die Zeitpläne des Ofens, die Wahl der Betriebsart und die Reinigungszyklen bleiben in der
  Ecoforest-App.
- Das Modul liefert ein selbstsigniertes Zertifikat, das so akzeptiert wird (wie es die
  Ecoforest-App und Home Assistant tun): Nutze es in einem vertrauenswürdigen Netzwerk.
- Ein Ofen pro Integration.
- Das Modul verträgt mehrere Clients gleichzeitig schlecht: Ein sehr kurzes Intervall kann die
  Ecoforest-App verlangsamen.

## Fehlerbehebung

- **Antwortet nicht**: Prüfe die Adresse, ob Gladys und der Ofen im selben Netzwerk sind und ob das
  Modul in der App Ecoforest Home antwortet. Wenn du den Port geändert hast, gib ihn an, z. B.
  `192.0.2.10:8000`.
- **Anmeldung abgelehnt**: Der Benutzername ist die Seriennummer, das Passwort die ersten 8 Zeichen
  des WLAN-Passworts, beides auf dem Etikett des Moduls.
- **Kein Ecoforest-Ofen**: Unter dieser Adresse antwortet ein anderes Gerät.
- **Nicht erreichbar** im Zustand: Der Ofen antwortet nicht (ein Ofen, der antwortete, bekommt erst
  eine zweite Chance); seine letzten Werte bleiben.
- Protokolle: Setze `LOG_LEVEL=debug`, um jede Abfrage zu sehen.

## Danksagung

Aufgebaut auf dem, was [pyecoforest](https://github.com/pjanuario/pyecoforest) (Pedro Januário,
MIT) über das Modul herausgefunden hat, wie es die Home-Assistant-Integration `ecoforest` (Apache
2.0) nutzt. Nicht mit Ecoforest verbunden.
