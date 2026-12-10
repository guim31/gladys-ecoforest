# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [1.0.0] - 2026-12-10

### Added

- Ecoforest pellet stoves and inserts over the local Wi-Fi module (HTTPS,
  serial number and password), without the cloud: one device per stove.
- On/off, power level (1 to 9) and target temperature, writable only when
  "Allow commands" is on.
- Room, flue gas, NTC probe and board temperatures; state, operation mode and
  alarm in words; air depression, working hours, ignitions, online.
- Scene triggers "alarm" (filter by kind: out of pellets, air depression,
  board overheating, other) and "state changed" (filter by the new state).
- Scene action "Ecoforest stove command": turn on (optionally at a power
  level) or off.
- Dashboard widget: temperatures, setpoint, state, mode, alarm, with on/off and
  setpoint buttons.
- "Test the connection" action; texts in English, French, German and Spanish.

[Unreleased]: https://github.com/guim31/gladys-ecoforest/compare/v1.0.0...HEAD
[1.0.0]: https://github.com/guim31/gladys-ecoforest/releases/tag/v1.0.0
