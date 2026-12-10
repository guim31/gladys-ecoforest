// -----------------------------------------------------------------------------
// Every text the integration produces, in the four languages of the Gladys
// interface. German says "du", Spanish "usted" (test/i18n.test.js checks it).
//
// Two kinds of tables:
//   - one table per language (NAMES, STATE_LABELS...): texts fixed in Gladys
//     in the language of the config (`language`, French by default), since a
//     device integration does not receive the user's language;
//   - multi-language objects (MESSAGES): the core picks the user's language.
// -----------------------------------------------------------------------------

export const LANGS = ['en', 'fr', 'de', 'es'];

/** Feature names, fixed when the device is added to Gladys. */
export const NAMES = {
  en: {
    stove: 'Stove',
    power_level: 'Power level',
    target_temperature: 'Target temperature',
    room_temperature: 'Room temperature',
    flue_gas_temperature: 'Flue gas temperature',
    ntc_temperature: 'Probe temperature',
    cpu_temperature: 'Board temperature',
    state: 'State',
    mode: 'Operation mode',
    alarm: 'Alarm',
    depression: 'Air depression',
    working_hours: 'Working hours',
    ignitions: 'Ignitions',
    online: 'Online',
  },
  fr: {
    stove: 'Poêle',
    power_level: 'Niveau de puissance',
    target_temperature: 'Température de consigne',
    room_temperature: 'Température ambiante',
    flue_gas_temperature: 'Température des fumées',
    ntc_temperature: 'Température de la sonde',
    cpu_temperature: 'Température de la carte',
    state: 'État',
    mode: 'Mode de fonctionnement',
    alarm: 'Alarme',
    depression: "Dépression d'air",
    working_hours: 'Heures de fonctionnement',
    ignitions: 'Allumages',
    online: 'En ligne',
  },
  de: {
    stove: 'Ofen',
    power_level: 'Leistungsstufe',
    target_temperature: 'Solltemperatur',
    room_temperature: 'Raumtemperatur',
    flue_gas_temperature: 'Abgastemperatur',
    ntc_temperature: 'Fühlertemperatur',
    cpu_temperature: 'Platinentemperatur',
    state: 'Zustand',
    mode: 'Betriebsart',
    alarm: 'Alarm',
    depression: 'Luftunterdruck',
    working_hours: 'Betriebsstunden',
    ignitions: 'Zündungen',
    online: 'Online',
  },
  es: {
    stove: 'Estufa',
    power_level: 'Nivel de potencia',
    target_temperature: 'Temperatura de consigna',
    room_temperature: 'Temperatura ambiente',
    flue_gas_temperature: 'Temperatura de humos',
    ntc_temperature: 'Temperatura de la sonda',
    cpu_temperature: 'Temperatura de la placa',
    state: 'Estado',
    mode: 'Modo de funcionamiento',
    alarm: 'Alarma',
    depression: 'Depresión de aire',
    working_hours: 'Horas de funcionamiento',
    ignitions: 'Encendidos',
    online: 'En línea',
  },
};

/** Running states (src/ecoforest/model.js STATE), plus "offline". */
export const STATE_LABELS = {
  en: {
    off: 'Off',
    starting: 'Starting',
    pre_heating: 'Pre-heating',
    on: 'Heating',
    shutting_down: 'Shutting down',
    stand_by: 'Standby',
    alarm: 'Alarm',
    unknown: 'Unknown',
    offline: 'Unreachable',
  },
  fr: {
    off: 'Éteint',
    starting: 'Allumage',
    pre_heating: 'Préchauffage',
    on: 'En chauffe',
    shutting_down: 'Extinction',
    stand_by: 'Veille',
    alarm: 'Alarme',
    unknown: 'Inconnu',
    offline: 'Injoignable',
  },
  de: {
    off: 'Aus',
    starting: 'Zündung',
    pre_heating: 'Vorheizen',
    on: 'Heizt',
    shutting_down: 'Abschalten',
    stand_by: 'Standby',
    alarm: 'Alarm',
    unknown: 'Unbekannt',
    offline: 'Nicht erreichbar',
  },
  es: {
    off: 'Apagada',
    starting: 'Encendido',
    pre_heating: 'Precalentamiento',
    on: 'Calentando',
    shutting_down: 'Apagándose',
    stand_by: 'En espera',
    alarm: 'Alarma',
    unknown: 'Desconocido',
    offline: 'Inaccesible',
  },
};

/** Operation modes (model.js MODE). */
export const MODE_LABELS = {
  en: { power: 'Power', temperature: 'Temperature', emergency: 'Emergency', unknown: 'Unknown' },
  fr: {
    power: 'Puissance',
    temperature: 'Température',
    emergency: 'Secours',
    unknown: 'Inconnu',
  },
  de: {
    power: 'Leistung',
    temperature: 'Temperatur',
    emergency: 'Notbetrieb',
    unknown: 'Unbekannt',
  },
  es: {
    power: 'Potencia',
    temperature: 'Temperatura',
    emergency: 'Emergencia',
    unknown: 'Desconocido',
  },
};

/** Alarm kinds (model.js ALARM). */
export const ALARM_LABELS = {
  en: {
    none: 'None',
    air_depression: 'Air depression',
    pellets: 'Out of pellets',
    cpu_overheating: 'Board overheating',
    unknown: 'Alarm',
  },
  fr: {
    none: 'Aucune',
    air_depression: "Dépression d'air",
    pellets: 'Plus de granulés',
    cpu_overheating: 'Surchauffe de la carte',
    unknown: 'Alarme',
  },
  de: {
    none: 'Keiner',
    air_depression: 'Luftunterdruck',
    pellets: 'Keine Pellets',
    cpu_overheating: 'Platine überhitzt',
    unknown: 'Alarm',
  },
  es: {
    none: 'Ninguna',
    air_depression: 'Depresión de aire',
    pellets: 'Sin pellets',
    cpu_overheating: 'Placa sobrecalentada',
    unknown: 'Alarma',
  },
};

export const pick = (table, language) => table[language] ?? table.fr;

/** "Out of pellets (A099)", "None". */
export function alarmLabel(language, kind, code) {
  const label = pick(ALARM_LABELS, language)[kind] ?? pick(ALARM_LABELS, language).unknown;
  return code ? `${label} (${code})` : label;
}

/** Texts of the dashboard widget, in the language of the user. */
export const WIDGET_TEXT = {
  en: {
    room: 'Room',
    flueGas: 'Flue gas',
    power: 'Power level',
    target: 'Target',
    state: 'State',
    mode: 'Mode',
    alarm: 'Alarm',
    turnOn: 'Turn on',
    turnOff: 'Turn off',
    setPower: 'Power level',
    setTemperature: 'Target',
    powerField: 'Power level (1 to 9)',
    temperatureField: 'Target temperature (°C)',
    pick: 'Choose an Ecoforest stove in the widget settings.',
    unknownDevice: 'This stove is unknown: check the integration configuration.',
  },
  fr: {
    room: 'Ambiance',
    flueGas: 'Fumées',
    power: 'Puissance',
    target: 'Consigne',
    state: 'État',
    mode: 'Mode',
    alarm: 'Alarme',
    turnOn: 'Allumer',
    turnOff: 'Éteindre',
    setPower: 'Puissance',
    setTemperature: 'Consigne',
    powerField: 'Niveau de puissance (1 à 9)',
    temperatureField: 'Température de consigne (°C)',
    pick: 'Choisissez un poêle Ecoforest dans les réglages du widget.',
    unknownDevice: "Ce poêle est inconnu : vérifiez la configuration de l'intégration.",
  },
  de: {
    room: 'Raum',
    flueGas: 'Abgas',
    power: 'Leistung',
    target: 'Soll',
    state: 'Zustand',
    mode: 'Modus',
    alarm: 'Alarm',
    turnOn: 'Einschalten',
    turnOff: 'Ausschalten',
    setPower: 'Leistung',
    setTemperature: 'Soll',
    powerField: 'Leistungsstufe (1 bis 9)',
    temperatureField: 'Solltemperatur (°C)',
    pick: 'Wähle in den Widget-Einstellungen einen Ecoforest-Ofen.',
    unknownDevice: 'Dieser Ofen ist unbekannt: Prüfe die Konfiguration der Integration.',
  },
  es: {
    room: 'Ambiente',
    flueGas: 'Humos',
    power: 'Potencia',
    target: 'Consigna',
    state: 'Estado',
    mode: 'Modo',
    alarm: 'Alarma',
    turnOn: 'Encender',
    turnOff: 'Apagar',
    setPower: 'Potencia',
    setTemperature: 'Consigna',
    powerField: 'Nivel de potencia (1 a 9)',
    temperatureField: 'Temperatura de consigna (°C)',
    pick: 'Elija una estufa Ecoforest en los ajustes del widget.',
    unknownDevice: 'Esta estufa es desconocida: compruebe la configuración de la integración.',
  },
};

/** Messages shown by Gladys: the core picks the language of the user. */
export const MESSAGES = {
  notConfigured: {
    en: 'Enter the address of the stove, its serial number and its password.',
    fr: "Saisissez l'adresse du poêle, son numéro de série et son mot de passe.",
    de: 'Gib die Adresse des Ofens, seine Seriennummer und sein Passwort ein.',
    es: 'Introduzca la dirección de la estufa, su número de serie y su contraseña.',
  },
  invalidHost: {
    en: 'The address of the stove is not valid (e.g. 192.0.2.10 or https://192.0.2.10:8000).',
    fr: "L'adresse du poêle n'est pas valide (ex. 192.0.2.10 ou https://192.0.2.10:8000).",
    de: 'Die Adresse des Ofens ist ungültig (z. B. 192.0.2.10 oder https://192.0.2.10:8000).',
    es: 'La dirección de la estufa no es válida (p. ej. 192.0.2.10 o https://192.0.2.10:8000).',
  },
  initFailed: {
    en: 'The integration could not start: see its logs.',
    fr: "L'intégration n'a pas pu démarrer : consultez ses journaux.",
    de: 'Die Integration konnte nicht starten: Sieh dir ihre Protokolle an.',
    es: 'La integración no ha podido iniciarse: consulte sus registros.',
  },
  failure: {
    unreachable: (where) => ({
      en: `${where} does not answer: check the address and that the stove's Wi-Fi module is on.`,
      fr: `${where} ne répond pas : vérifiez l'adresse et que le module Wi-Fi du poêle est allumé.`,
      de: `${where} antwortet nicht: Prüfe die Adresse und ob das WLAN-Modul des Ofens an ist.`,
      es: `${where} no responde: compruebe la dirección y que el módulo Wi-Fi de la estufa está encendido.`,
    }),
    auth: (where) => ({
      en: `${where} refused the login: the username is the serial number, the password the first 8 characters of the Wi-Fi password on the label.`,
      fr: `${where} refuse l'identification : l'identifiant est le numéro de série, le mot de passe les 8 premiers caractères du mot de passe Wi-Fi de l'étiquette.`,
      de: `${where} lehnt die Anmeldung ab: Benutzername ist die Seriennummer, Passwort die ersten 8 Zeichen des WLAN-Passworts auf dem Etikett.`,
      es: `${where} rechaza el acceso: el usuario es el número de serie y la contraseña los 8 primeros caracteres de la contraseña Wi-Fi de la etiqueta.`,
    }),
    http: (where) => ({
      en: `${where} answered with an error: is it an Ecoforest stove?`,
      fr: `${where} a répondu par une erreur : est-ce bien un poêle Ecoforest ?`,
      de: `${where} hat mit einem Fehler geantwortet: Ist es ein Ecoforest-Ofen?`,
      es: `${where} ha respondido con un error: ¿es una estufa Ecoforest?`,
    }),
    not_ecoforest: (where) => ({
      en: `${where} is not an Ecoforest stove, or its firmware is not supported.`,
      fr: `${where} n'est pas un poêle Ecoforest, ou son firmware n'est pas pris en charge.`,
      de: `${where} ist kein Ecoforest-Ofen, oder seine Firmware wird nicht unterstützt.`,
      es: `${where} no es una estufa Ecoforest, o su firmware no es compatible.`,
    }),
    busy: (where) => ({
      en: `${where} is busy with another request: nothing was sent, try again in a few seconds.`,
      fr: `${where} est occupé par une autre requête : rien n'a été envoyé, réessayez dans quelques secondes.`,
      de: `${where} ist mit einer anderen Anfrage beschäftigt: Nichts wurde gesendet, versuche es in ein paar Sekunden erneut.`,
      es: `${where} está ocupada con otra petición: no se ha enviado nada, inténtelo de nuevo en unos segundos.`,
    }),
    rejected: (where) => ({
      en: `${where} refused the command.`,
      fr: `${where} a refusé la commande.`,
      de: `${where} hat den Befehl abgelehnt.`,
      es: `${where} ha rechazado la orden.`,
    }),
  },
  commandUnconfirmed: (where) => ({
    en: `${where} did not confirm the command in time: it may still apply it. Check its state before trying again.`,
    fr: `${where} n'a pas confirmé la commande à temps : il peut encore l'appliquer. Vérifiez son état avant de réessayer.`,
    de: `${where} hat den Befehl nicht rechtzeitig bestätigt: Er kann ihn noch ausführen. Prüfe den Zustand, bevor du es erneut versuchst.`,
    es: `${where} no ha confirmado la orden a tiempo: aún puede aplicarla. Compruebe su estado antes de volver a intentarlo.`,
  }),
  testOk: (name, model, serial) => ({
    en: `${name} answers: ${model}, serial number ${serial}.`,
    fr: `${name} répond : ${model}, numéro de série ${serial}.`,
    de: `${name} antwortet: ${model}, Seriennummer ${serial}.`,
    es: `${name} responde: ${model}, número de serie ${serial}.`,
  }),
  controlDisabled: {
    en: 'Commands are off: turn on "Allow commands" in the integration settings.',
    fr: "Les commandes sont désactivées : cochez « Autoriser les commandes » dans les réglages de l'intégration.",
    de: 'Befehle sind aus: Aktiviere „Befehle erlauben“ in den Einstellungen der Integration.',
    es: 'Las órdenes están desactivadas: active «Permitir órdenes» en los ajustes de la integración.',
  },
  unknownStove: {
    en: 'This stove is unknown: check the integration configuration.',
    fr: "Ce poêle est inconnu : vérifiez la configuration de l'intégration.",
    de: 'Dieser Ofen ist unbekannt: Prüfe die Konfiguration der Integration.',
    es: 'Esta estufa es desconocida: compruebe la configuración de la integración.',
  },
  powerOutOfRange: (min, max) => ({
    en: `The power level goes from ${min} to ${max}.`,
    fr: `Le niveau de puissance va de ${min} à ${max}.`,
    de: `Die Leistungsstufe geht von ${min} bis ${max}.`,
    es: `El nivel de potencia va de ${min} a ${max}.`,
  }),
  temperatureOutOfRange: (min, max) => ({
    en: `The target temperature goes from ${min} to ${max} °C.`,
    fr: `La température de consigne va de ${min} à ${max} °C.`,
    de: `Die Solltemperatur geht von ${min} bis ${max} °C.`,
    es: `La temperatura de consigna va de ${min} a ${max} °C.`,
  }),
  powerSet: (level) => ({
    en: `Power level set to ${level}.`,
    fr: `Niveau de puissance réglé sur ${level}.`,
    de: `Leistungsstufe auf ${level} gesetzt.`,
    es: `Nivel de potencia ajustado a ${level}.`,
  }),
  temperatureSet: (celsius) => ({
    en: `Target temperature set to ${celsius} °C.`,
    fr: `Température de consigne réglée à ${celsius} °C.`,
    de: `Solltemperatur auf ${celsius} °C gesetzt.`,
    es: `Temperatura de consigna ajustada a ${celsius} °C.`,
  }),
  turnedOn: {
    en: 'Stove turned on.',
    fr: 'Poêle allumé.',
    de: 'Ofen eingeschaltet.',
    es: 'Estufa encendida.',
  },
  turnedOff: {
    en: 'Stove turned off.',
    fr: 'Poêle éteint.',
    de: 'Ofen ausgeschaltet.',
    es: 'Estufa apagada.',
  },
  unknownCommand: {
    en: 'Unknown command: update the integration.',
    fr: "Commande inconnue : mettez à jour l'intégration.",
    de: 'Unbekannter Befehl: Aktualisiere die Integration.',
    es: 'Orden desconocida: actualice la integración.',
  },
  readOnly: {
    en: 'This feature cannot be controlled.',
    fr: 'Cette fonctionnalité ne se pilote pas.',
    de: 'Diese Funktion lässt sich nicht steuern.',
    es: 'Esta función no se puede controlar.',
  },
  noValueReceived: {
    en: 'No value received: Gladys 5.2.0 or later is needed.',
    fr: 'Aucune valeur reçue : Gladys 5.2.0 ou plus récent est nécessaire.',
    de: 'Kein Wert erhalten: Gladys 5.2.0 oder neuer ist nötig.',
    es: 'No se ha recibido ningún valor: se necesita Gladys 5.2.0 o posterior.',
  },
};

/** One message from several, line by line. */
export function joinMessages(messages, separator = '\n') {
  const result = {};
  for (const lang of LANGS) {
    result[lang] = messages.map((message) => message[lang]).join(separator);
  }
  return result;
}

/**
 * A failure shown in red by Gladys: the handler throws it, its message is the
 * multi-language object (the core picks the user's language).
 */
export class ActionFailure extends Error {
  constructor(text) {
    super(text.en);
    this.name = 'ActionFailure';
    this.text = text;
    this.message = text;
  }
}
