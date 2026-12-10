# Ecoforest

Connect your **Ecoforest** pellet stove or insert to Gladys, through its Wi-Fi module on your
local network, as the Ecoforest Home app does: no cloud.

> **Developed without the hardware: feedback welcome.** The integration speaks to the module as
> the `pyecoforest` library and the Home Assistant integration do, and is tested against a
> simulated module built from the answers of a real Cordoba Glass. Tell us on the Gladys forum
> how it behaves with yours.

## What you get

One device per stove:

- **on/off** of the stove;
- **power level** (1 to 9) and **target temperature**, the setpoint the stove follows depending
  on its operation mode;
- **room temperature**, **flue gas temperature**, temperature of the NTC probe and of the
  control board;
- **state**: off, starting, pre-heating, heating, shutting down, standby, alarm;
- **operation mode** (power, temperature, emergency) and **alarm** (out of pellets, air
  depression, board overheating, or the code of another alarm);
- air depression, working hours, number of ignitions, online or not.

## Requirements

- Gladys 5.2.0 or later.
- An Ecoforest stove with its Wi-Fi module (the one the Ecoforest Home app uses), on the same
  local network as Gladys, with a **fixed IP address** (a DHCP reservation in your router).
- Its **serial number** and the **first 8 characters of its Wi-Fi password**, both printed on the
  label of the module.

## Configuration

| Setting                       | What to enter                                                                         |
| ----------------------------- | ------------------------------------------------------------------------------------- |
| Stove address                 | The IP address of the module, e.g. `192.0.2.10`. HTTPS and port 8000 are the default. |
| Username (serial number)      | The serial number of the stove.                                                       |
| Password                      | The first 8 characters of the Wi-Fi password on the label.                            |
| Refresh interval              | 10 s to 1 min (30 s by default). Each read is three requests to the module.           |
| Allow commands                | Off by default: see below.                                                            |
| Language of the feature names | Names given to the features of a new stove, and language of its texts.                |

Save, then use **Test the connection**: it shows the model and the serial number of the stove,
or why it does not answer. The stove then appears in the **Discover** tab: add it.

## Commands

While **Allow commands** is off, Gladys only reads the stove: on/off, power level and target
temperature refuse every change, in red. Once it is on, they can be set from the device, the
widget and scenes. The core's generic switch paths ("turn the switches on/off" in a scene or in
the chat) then reach the stove too. The widget asks for confirmation before turning on or off.
A command is not sent when the module stays busy with another request: retry a few seconds later.

A pellet stove is not a light: lighting it needs a clean burner and pellets in the tank, and
nobody may be home to watch it. Allow the commands only if you accept that a scene, or a wrong
tap, lights or stops the stove.

The power level goes from 1 to 9, the target temperature from 5 to 35 °C (rounded to the half
degree; whole degrees only from the widget form). The stove only follows the setpoint of its current mode, chosen on the stove or in the
Ecoforest app.

## Scenes

Triggers:

- **Ecoforest: alarm**: the stove raised an alarm. Filter by stove and by kind of alarm (out of
  pellets, air depression, board overheating, other). Variables: stove name, alarm, alarm code.
- **Ecoforest: state changed**: the stove moved to another state. Filter by stove and by the new
  state, e.g. "heating" to know the room will warm up, "off" or "standby". Variables: stove name,
  new state.

Neither fires when the integration starts, nor when the stove comes back after being
unreachable: a stove already in alarm at startup sends no event.

Action **Ecoforest stove command** (needs "Allow commands"): turn on, optionally setting the power
level first, or turn off (the level is then ignored). It fails in red if the stove refuses or does not answer.

## Dashboard

The **Ecoforest** widget shows the room temperature, the setpoint of the current mode (power
level or target temperature), the flue gas temperature, then the state, mode and alarm. With the
commands allowed, it adds **Turn on**, **Turn off** and a button that opens a form for the
setpoint. The **Hide** setting removes the status block, the on/off buttons or the setpoint
button.

## Limits

- Developed without the hardware: only the Cordoba Glass answers are known for sure. Another
  model may name or code its values differently; tell us.
- The stove's own schedules, the choice of the operation mode and the cleaning cycles stay in the
  Ecoforest app.
- The module serves a self-signed certificate, accepted as is (as the Ecoforest app and Home
  Assistant do): use it on a network you trust.
- One stove per integration.
- Only one client at a time talks well to the module: a very short refresh interval can slow the
  Ecoforest app down.

## Troubleshooting

- **Does not answer**: check the address, that Gladys and the stove are on the same network, and
  that the module answers in the Ecoforest Home app. If you changed the port, write it, e.g.
  `192.0.2.10:8000`.
- **Login refused**: the username is the serial number, the password the first 8 characters of
  the Wi-Fi password, both on the label of the module.
- **Not an Ecoforest stove**: another device answers at this address.
- **Unreachable** in the state: the stove does not answer (a stove that was answering is
  given a second chance first); its last values stay.
- Logs: set `LOG_LEVEL=debug` to see every read.

## Credits

Built on what [pyecoforest](https://github.com/pjanuario/pyecoforest) (Pedro Januário, MIT)
learned about the module, as used by the Home Assistant `ecoforest` integration (Apache 2.0).
Not affiliated with Ecoforest.
