# Ecoforest

Conecte su estufa o insert de pellets **Ecoforest** a Gladys, mediante su módulo Wi-Fi en su red
local, como lo hace la app Ecoforest Home: sin nube.

> **Desarrollada sin el hardware: sus comentarios son bienvenidos.** La integración habla con el
> módulo como la biblioteca `pyecoforest` y la integración de Home Assistant, y se prueba contra
> un módulo simulado construido a partir de las respuestas de una Cordoba Glass real. Cuéntenos en
> el foro de Gladys cómo se comporta con la suya.

## Qué obtiene

Un dispositivo por estufa:

- **encendido/apagado** de la estufa;
- **nivel de potencia** (1 a 9) y **temperatura de consigna**, la consigna que sigue la estufa
  según su modo de funcionamiento;
- **temperatura ambiente**, **temperatura de humos**, temperatura de la sonda NTC y de la placa
  electrónica;
- **estado**: apagada, encendido, precalentamiento, calentando, apagándose, en espera, alarma;
- **modo de funcionamiento** (potencia, temperatura, emergencia) y **alarma** (sin pellets,
  depresión de aire, placa sobrecalentada o el código de otra alarma);
- depresión de aire, horas de funcionamiento, número de encendidos, en línea o no.

## Requisitos

- Gladys 5.2.0 o posterior.
- Una estufa Ecoforest con su módulo Wi-Fi (el que usa la app Ecoforest Home), en la misma red
  local que Gladys, con una **dirección IP fija** (reserva DHCP en su router).
- Su **número de serie** y los **8 primeros caracteres de su contraseña Wi-Fi**, ambos en la
  etiqueta del módulo.

## Configuración

| Ajuste                                 | Qué introducir                                                                    |
| -------------------------------------- | --------------------------------------------------------------------------------- |
| Dirección de la estufa                 | La dirección IP del módulo, p. ej. `192.0.2.10`. HTTPS y puerto 8000 por defecto. |
| Usuario (número de serie)              | El número de serie de la estufa.                                                  |
| Contraseña                             | Los 8 primeros caracteres de la contraseña Wi-Fi de la etiqueta.                  |
| Intervalo de actualización             | De 10 s a 1 min (30 s por defecto). Cada lectura son tres peticiones al módulo.   |
| Permitir órdenes                       | Desactivado por defecto: vea más abajo.                                           |
| Idioma de los nombres de las funciones | Nombres de las funciones de una estufa nueva e idioma de sus textos.              |

Guarde y use **Probar la conexión**: muestra el modelo y el número de serie de la estufa, o el
motivo por el que no responde. La estufa aparece luego en la pestaña **Descubrir**: añádala.

## Órdenes

Mientras **Permitir órdenes** esté desactivado, Gladys solo lee la estufa: encendido/apagado,
nivel de potencia y temperatura de consigna rechazan todo cambio, en rojo. Una vez activado, se
ajustan desde el dispositivo, el widget y las escenas. Las órdenes genéricas de interruptores del núcleo («encender/apagar los
interruptores» en una escena o en el chat) llegan entonces también a la estufa. El widget pide
confirmación antes de encender o apagar. Una orden no se envía si el módulo sigue ocupado con otra
petición: vuelva a intentarlo unos segundos después.

Una estufa de pellets no es una lámpara: encenderla requiere un quemador limpio y pellets en el
depósito, y quizá no haya nadie en casa para vigilarla. Permita las órdenes solo si acepta que
una escena, o un toque por error, encienda o apague la estufa.

El nivel de potencia va de 1 a 9 y la temperatura de consigna de 5 a 35 °C (redondeada al medio
grado; solo grados enteros desde el formulario del widget). La estufa solo sigue la consigna de su modo actual, elegido en la estufa o en la app
Ecoforest.

## Escenas

Disparadores:

- **Ecoforest: alarma**: la estufa ha activado una alarma. Filtro por estufa y por tipo de alarma
  (sin pellets, depresión de aire, placa sobrecalentada, otra). Variables: nombre de la estufa,
  alarma, código de alarma.
- **Ecoforest: cambio de estado**: la estufa ha pasado a otro estado. Filtro por estufa y por
  nuevo estado, por ejemplo «calentando» para saber que la habitación se va a calentar,
  «apagada» o «en espera». Variables: nombre de la estufa, nuevo estado.

Ninguno se activa al iniciar la integración, ni cuando la estufa vuelve tras estar inaccesible:
una estufa ya en alarma al inicio no envía ningún evento.

Acción **Orden de la estufa Ecoforest** (requiere «Permitir órdenes»): encender, ajustando
antes el nivel de potencia si lo desea, o apagar (el nivel se ignora entonces). Falla en rojo si la estufa rechaza la orden o no
responde.

## Panel

El widget **Ecoforest** muestra la temperatura ambiente, la consigna del modo actual (nivel de
potencia o temperatura de consigna), la temperatura de humos y luego el estado, el modo y la
alarma. Con las órdenes permitidas, añade **Encender**, **Apagar** y un botón que abre un
formulario para la consigna. El ajuste **Ocultar** quita el bloque de estado, los botones de
encendido o el botón de consigna.

## Límites

- Desarrollada sin el hardware: solo se conocen con certeza las respuestas de la Cordoba Glass.
  Otro modelo puede nombrar o codificar sus valores de otra forma; díganoslo.
- Las programaciones de la estufa, la elección del modo de funcionamiento y los ciclos de limpieza
  siguen en la app Ecoforest.
- El módulo sirve un certificado autofirmado, aceptado tal cual (como hacen la app Ecoforest y
  Home Assistant): úselo en una red de confianza.
- Una estufa por integración.
- El módulo gestiona mal varios clientes a la vez: un intervalo muy corto puede ralentizar la app
  Ecoforest.

## Solución de problemas

- **No responde**: compruebe la dirección, que Gladys y la estufa están en la misma red y que el
  módulo responde en la app Ecoforest Home. Si ha cambiado el puerto, indíquelo, p. ej.
  `192.0.2.10:8000`.
- **Acceso rechazado**: el usuario es el número de serie y la contraseña los 8 primeros caracteres
  de la contraseña Wi-Fi, ambos en la etiqueta del módulo.
- **No es una estufa Ecoforest**: otro dispositivo responde en esta dirección.
- **Inaccesible** en el estado: la estufa no responde (una estufa que respondía tiene antes una
  segunda oportunidad); se conservan sus últimos valores.
- Registros: ajuste `LOG_LEVEL=debug` para ver cada lectura.

## Créditos

Basada en lo que [pyecoforest](https://github.com/pjanuario/pyecoforest) (Pedro Januário, MIT)
aprendió del módulo, tal como lo usa la integración `ecoforest` de Home Assistant (Apache 2.0).
Sin relación con Ecoforest.
