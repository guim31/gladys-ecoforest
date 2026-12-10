# Ecoforest fixtures

Raw answers of `recepcion_datos_4.cgi`, one file per operation code, copied from
the tests of [pyecoforest](https://github.com/pjanuario/pyecoforest) (MIT,
Pedro Januário), recorded on a Cordoba Glass (`CC2014_v2`, firmware
`30Abr19_v2z`). Only the serial number (`Ns`) was replaced by an invented one.
The files keep the device's quirks: leading spaces before the keys, a last line
without newline (dropped by the parser, as pyecoforest does), an empty answer to
the on/off command.
