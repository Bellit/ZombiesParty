# ZombiesParty — Documento de diseño

Juego de navegador cooperativo (1 jugador al principio; objetivo final de 2 a 4 jugadores) de supervivencia a oleadas de zombies, con vista isométrica.

## Concepto
Al empezar la partida eliges una de las 4 o 5 bases del mapa. A partir de ahí llegan oleadas de zombies. Entre oleada y oleada hay **90 segundos** para salir, saquear materiales y volver para reparar o construir defensas.

## Jugabilidad

| Tema | Decisión |
|---|---|
| Control | WASD para moverse + ratón para apuntar y disparar (el mando, más adelante) |
| Combate | Armas de fuego con munición limitada + arma cuerpo a cuerpo sin coste |
| Defensas | Colocación libre en una cuadrícula isométrica dentro de la zona de la base |
| Tipos de defensa | Muros/barricadas, torretas automáticas, trampas y puertas (los jugadores pasan, los zombies no). Las defensas son más estrechas que la casilla: el arma cuerpo a cuerpo alcanza a los zombies del otro lado, pero ellos no alcanzan al jugador |
| Materiales | Vallas, árboles, arbustos, cajas y muebles se rompen a golpes; vehículos y cofres se rebuscan manteniendo E. Se consiguen saqueando objetos del mapa (cajas, vallas, árboles, coches, autobuses, motos, cofres). Cada objeto saqueado reaparece en su sitio 3 oleadas después |
| Tipos de material | Madera, metal, munición, piezas electrónicas (torretas) y combustible (trampas de fuego, generador) |
| Exterior en la pausa | Algunos zombies errantes; hay riesgo, pero no son la oleada |
| Si no vuelves a tiempo | La oleada empieza igual y tienes que volver luchando |
| Derrota | Cae el **núcleo** de la base. Un jugador muerto reaparece en la siguiente pausa o lo reanima un compañero |
| Victoria | Oleada final (unas 20) con un jefe y la llegada del rescate. Después se desbloquea un modo infinito |
| Progresión en partida | Solo la barricada al empezar; el resto de defensas se desbloquea con planos encontrados al saquear (cada uno con una oleada mínima: muro de metal y pinchos desde la 1, puerta desde la 3, torreta desde la 6). Los planos son de todo el equipo |
| Progresión | Desbloqueos entre partidas (armas, defensas, personajes, mapas); cada partida empieza de cero en poder |
| Enemigos | Variedad progresiva: básico, luego corredor, tanque, explosivo, escupidor… y jefe |

## Mapa
- Fijo, diseñado a mano (con Tiled).
- Ambientación: **pueblo pequeño** (gasolinera, supermercado, comisaría, iglesia, casas…).
- Tamaño mediano (unas 4–6 pantallas), con la cámara siguiendo al jugador. En 90 s no da tiempo a recorrerlo todo.
- Cada base tiene **ventajas y desventajas** (muros más fuertes, cercanía a ciertos recursos, número de entradas…).

## Estilo visual
- Tono **desenfadado y con humor**: colores vivos y zombies algo cómicos.
- Pixel art en **alta resolución** (personajes de unos 48–64 px) con efectos modernos: luces, partículas y sombras suaves.
- La pausa es de día o atardecer y las **oleadas son de noche**, con iluminación dinámica (después del hito 1).
- Gráficos **provisionales** al principio; el arte definitivo se sustituye después sin tocar la lógica.

## Tecnología
- Cliente: **TypeScript + Phaser 3 + Vite**.
- Multijugador: **servidor autoritativo con Colyseus (Node.js)**; salas privadas con código o enlace.
- Arquitectura: la lógica de la partida (simulación) queda separada del dibujado desde el primer día, para poder llevarla al servidor.
- Guardado: `localStorage` (sin cuentas).
- Despliegue: cliente en Netlify, Vercel o GitHub Pages y servidor en Fly.io, Railway o similar.
- Control de versiones: git, con repositorio privado en GitHub.
- Objetivo del proyecto: jugar con amigos.

## Hito 1 — Bucle básico
- Mapa pequeño del pueblo con 2 bases para elegir.
- Movimiento isométrico, disparo con munición limitada y ataque cuerpo a cuerpo.
- Zombie básico y oleadas cada vez más difíciles.
- Pausa de 90 s entre oleadas.
- Saqueo de 2 materiales (madera y metal) rompiendo objetos.
- Construcción y reparación de muros y barricadas en la cuadrícula.
- Gráficos provisionales.

Estado: hecho.

## Hito 2 — Defensas y materiales (hecho, salvo el núcleo)
- [x] Defensas que se unen con las vecinas y son estrechas (el bate alcanza a través de ellas).
- [x] Puerta (pasan los jugadores, no los zombies), pinchos y torreta automática recargable.
- [x] Material «electrónica» (para torretas). Botín que reaparece y cajas de munición.
- [x] Derribar defensas propias (clic derecho; devuelve todo el material si no está dañada).
- [x] Torreta más grande y visible.
- [x] Planos: al empezar solo hay barricada; el resto se desbloquea con planos que salen al saquear, cada uno con una oleada mínima (torreta desde la 6).
- [x] Nuevas fuentes de material: vallas, árboles y arbustos (madera); coches, autobuses y motos (metal, electrónica, gasolina); cofres (armas y munición).
- [x] Combustible y trampa de fuego (plano desde la oleada 4; se carga con gasolina).
- [x] Armas en cofres: escopeta, rifle, hacha y machete.
- [x] Mapa de 80×80 con bosque, más casas con vallas, parada de autobús, granero y taller. Minimapa.
- [x] Cada objeto saqueado reaparece en su sitio 3 oleadas después.

El núcleo de la base como condición de derrota queda para más adelante (de momento se pierde al morir). Las decisiones están en [REVISAR.md](REVISAR.md).

## Hito 2b — Armas y edificios (hecho)
- [x] Munición por tipo: balas, cartuchos y balas de rifle.
- [x] Varias armas cuerpo a cuerpo con desgaste (F cambia, G suelta); el bate no se rompe.
- [x] Banco de trabajo (plano desde la oleada 1) para reparar las armas: 1 de metal y 1 de electrónica por arma.
- [x] Pausa de 90 s.
- [x] Tejados que se vuelven transparentes al entrar o al acercarte a la puerta.

## Hito 3 — Zombies, jefe y noche (hecho; falta repasarlo jugando)
- [x] Tipos de zombie, que entran de forma escalonada:
  - **Corredor** (desde la oleada 2): rápido y frágil.
  - **Explosivo** (desde la 4): revienta al morir o al tocar una defensa o a un jugador y daña todo lo que tiene cerca, zombies incluidos. Conviene matarlo de lejos.
  - **Escupidor** (desde la 5): se queda a distancia y lanza ácido por encima de los muros.
  - **Bruto** (desde la 6): grande, lento, con mucha vida; destroza defensas.
- [x] Jefes a mitad de las oleadas 10 (más flojo) y 20: un bruto gigante con barra de vida en pantalla. Cada cierto tiempo da un pisotón que daña las defensas cercanas y llama a corredores.
- [x] Noche durante las oleadas; amanece en la pausa. Ves en un círculo alrededor de ti y con una linterna hacia donde apuntas. Dan luz las farolas, las torretas, las trampas de fuego y los disparos.

## Hito 4 — Bloque de pisos (hecho)
- [x] Base nueva: un bloque de pisos de 3 plantas junto al cruce principal (sustituye a la casa crema del noreste).
- [x] Plantas: se sube y se baja por escaleras. Los zombies también suben, pero las escaleras son un cuello de botella: si cae la planta baja, te retiras a la de arriba.
- [x] Se construye en todas las plantas (barricadas en lo alto de la escalera, torretas arriba).
- [x] Solo luchas contra lo que está en tu planta: disparos, golpes, torretas, explosiones y ácido no atraviesan los suelos.
- [x] Vista: las plantas de encima de la tuya desaparecen; desde fuera se ve el edificio entero con su tejado.

## Hito 5 — Menús y desbloqueos (en curso)
Lo que se abre se gana con **logros**, y el progreso se guarda en el navegador. Para los logros y los puntos de mejora solo cuentan las partidas en normal y difícil. Va en tres tandas.

**Tanda 1 (hecha)**
- [x] Menú nuevo: eliges base, dificultad, modo y arma extra; ves tus logros y récords.
- [x] Bases: se empieza solo con la gasolinera. Comisaría: superar la oleada 5. Bloque de pisos: superar la oleada 10.
- [x] Dificultad: fácil (zombies con 70 % de vida, oleadas un 25 % más pequeñas, 120 s de preparación), normal (como ahora) y difícil (140 % de vida, oleadas un 30 % más grandes, 60 s). Difícil se abre al ganar en normal.
- [x] Arma extra: siempre llevas pistola y bate, y puedes empezar con una más. Cada arma se abre la primera vez que la encuentras.
- [x] Modo infinito: se abre al ganar. No hay final; cada 10 oleadas sale un jefe, cada vez más duro. Se guarda tu récord por base.
- [x] Al acabar la partida se ven los récords y lo que acabas de desbloquear.

**Tanda 2 (hecha)**
- [x] Personajes, cada uno con una ventaja y su logro:
  - Superviviente: el de siempre, sin ventaja. Abierto.
  - Policía: +50 % de munición máxima y empieza con más balas. Se abre con 500 zombies eliminados en total.
  - Carpintero: las defensas cuestan un 25 % menos. Se abre al construir 100 defensas.
  - Mecánica: torretas y trampas de fuego con +50 % de carga, y repara el doble. Se abre con 300 bajas de torretas y trampas.
  - Atleta: corre un 20 % más. Se abre al superar la oleada 15.
  - Médica: +30 de vida y se cura el doble entre oleadas. Se abre al ganar una partida.
- [x] Mejoras permanentes: munición máxima (+10 %), rebuscar más rápido (+10 %) y vida (+10), con 3 niveles cada una. Cada 250 zombies eliminados en total dan un punto para subir la que quieras.
- [x] Aspectos: color de camiseta, pantalón y pelo, un gorro y un complemento en la cara. Algunos se abren con logros (camiseta dorada, camuflaje, neón, casco, corona, gafas de sol).
- [x] Pantalla de personaje en el menú, con la figura en grande.

**Tanda 3 (hecha)**
- [x] Conducir: se abre al superar la oleada 8. Coches y motos aparcados (el autobús no). Pulsar E sube o baja del vehículo; mantener E sigue siendo rebuscar. Gasta la gasolina del inventario. Atropellar daña a los zombies y al vehículo; los golpes de los zombies van al vehículo. Si se rompe, explota y te deja a pie. Conduciendo no se dispara, ni se golpea, ni se rebusca, ni se construye. El coche aguanta más y atropella más fuerte; la moto corre más y es frágil.
- [x] Desafíos, que se abren al ganar en normal o difícil y se pueden combinar: solo cuerpo a cuerpo, sin torretas ni trampas, noche permanente y recursos escasos (la mitad de botín y lo saqueado no vuelve). Con desafíos el récord se guarda aparte.
- [x] Premios: superar la oleada 10 con un desafío da una pieza de aspecto (casco vikingo, parche, casco de minero, camiseta remendada); ganar con los cuatro a la vez da la corona de calavera.

## Sonido (adelantado del hito 7, hecho)
- [x] Todo generado por código con Web Audio, estilo 8 bits: no hay ficheros de sonido.
- [x] Efectos: cada arma, golpes, zombies (gemidos, golpes y muertes), explosiones, ácido, pisotón, madera y metal, construir, rebuscar, recoger, coche (motor, puertas y choques).
- [x] Avisos: sirena al empezar la oleada, cuenta atrás de los 5 últimos segundos de la pausa, jefe, latidos con poca vida, victoria, derrota y desbloqueos.
- [x] Ambiente: viento de día; de noche, viento flojo, un zumbido grave y grillos. Gemidos de los zombies cercanos, más seguidos cuantos más hay.
- [x] Música: en el menú, tranquila y con melodía (caja de música, flauta y acordes). Mientras saqueas entre oleadas, de miedo y tensión (dron grave que acaba en tritono, latidos, dos notas que acechan, campanas sueltas, cuerdas que suben, tic-tac). En la oleada, cañera pero tensa (132 ppm: bajo galopante, bombo sincopado, cuerdas cortas a contratiempo, trémolo de medio tono y subida de ruido al final de la vuelta). Con el jefe, más rápida, con tambores graves y un dron.
- [x] Sonido con posición: baja con la distancia, suena del lado donde pasa y lo de otras plantas suena apagado.
- [x] Volumen de efectos, música y ambiente en el menú y en la pausa, y M para silenciar. Se guarda.

## Nueva dirección: extracción (8-12-2026)
El juego pasa a ser de extracción: base principal con edificios y salidas de 5–10 minutos a zonas del mapa. El diseño está en GDD-EXTRACCION.md y sustituye a los hitos siguientes.

## Hitos siguientes (antes del giro a extracción)
6. Multijugador con Colyseus y salas con código.
7. Arte definitivo, pulir el sonido y despliegue.
