# ZombiesParty: giro a extracción (borrador, 8-12-2026)

Este documento recoge el nuevo enfoque del juego. El GDD.md describe el juego de oleadas que existe hoy; lo que sirva se reutiliza aquí.

## La idea en una frase

Desde una base principal sales a zonas peligrosas a por materiales y equipo. Tienes unos minutos para saquear y llegar a una salida antes de que llegue la horda. Con lo que traes, construyes y mejoras la base, que de vez en cuando también sufre un asalto.

## El bucle

1. **Base principal.** Preparas el equipo: 2 armas, objetos de uso rápido y una mochila vacía. Eliges zona.
2. **Salida (5–10 min).** Entras al mapa de la zona, saqueas y buscas mejoras. Zombies sueltos por todo el mapa.
3. **Extracción.** Hay 2–3 puntos de salida por mapa; alguno solo se abre un rato o con una condición. Al acabarse el tiempo llega una horda imparable: si no has salido, mueres.
4. **Vuelta a la base.** Desmontas lo que traes en materiales básicos, fabricas cosas y levantas o mejoras edificios.
5. **Asalto.** Cada pocas salidas, una horda ataca la base: aquí se usan los muros, torretas y trampas de ahora.

## Decisiones tomadas (8-12-2026)

1. **Oleadas:** se quedan como asaltos a la base principal de vez en cuando.
2. **Morir en una salida:** pierdes todo lo que llevas, salvo lo que lleves en un bolsillo seguro pequeño.
3. **Zonas:** cada zona es un mapa distinto, con su estilo y su botín (barrio, comisaría, hospital, granja, polígono…). Las más peligrosas dan mejor botín.
4. **Salir:** puntos de salida (2–3 por mapa) y horda final al acabarse el tiempo.
5. **Base:** parcelas fijas; en cada una levantas un edificio y lo subes de nivel (1–3).
6. **Progreso actual:** se adapta lo que encaje. Personajes, aspectos y logros se quedan; las mejoras por bajas pasan a ser los edificios de la base; el modo infinito y los desafíos se apartan por ahora.
7. **Inventario:** rejilla por casillas; cada objeto o pila ocupa una casilla. Una mochila mejor da más casillas.
8. **Jugadores:** cooperativo con base compartida (hasta 4, salas por código). Primero se hace en solitario y el multijugador después.

## Fase A: cómo quedó

- **Menú:** «Juego: Salida / Asedio». El asedio es el juego de oleadas de antes, hasta que lo sustituyan los asaltos (fase F). En «Salida» se elige zona (el pueblo) y se ve el almacén de la base.
- **Duración:** 7 minutos hasta la horda. Anochece en el último minuto.
- **Entrada:** por una de las cuatro carreteras, al azar.
- **Salidas:** las dos de los bordes más lejanas de la entrada, y un coche cerca del cruce que sale con 2 de gasolina. Para salir, 5 segundos dentro del círculo verde. Salen en el minimapa y abajo se dice cuál queda más cerca.
- **Zombies:** 16 sueltos al empezar, lejos de la entrada; cada minuto aparecen 3 más, y algo peores, fuera de tu vista.
- **Ruido:** disparos (18–24 casillas según el arma), golpes (5), romper cosas (8), explosiones (26) y el coche (14 al arrancar y cada segundo en marcha). Los zombies que lo oyen van a ese sitio y rebuscan por la zona unos 9 segundos. Desde otra planta se oye a menos de la mitad. El ruido acumulado trae zombies de fuera que vienen a mirar.
- **Vista:** te ven a 9 casillas de día, a 5,5 de noche y a 13 si vas en coche, siempre que nada les tape. A menos de 2 te notan aunque no te vean. Si te pierden 4 segundos, van a buscarte donde te vieron.
- **Horda:** al acabarse el tiempo, todos saben dónde estás y no paran de llegar, muchos corredores.
- **Al volver:** lo que traes (materiales, munición de más, armas y planos nuevos) va al almacén. Si mueres o abandonas, lo pierdes. Entras siempre con pistola, bate y 60 balas.
- **Música:** la de tensión mientras saqueas y la cañera con la horda.

## Equipo

- **2 armas** (de fuego o cuerpo a cuerpo).
- **Uso rápido:** de 2 a 5 huecos según la mochila: comida, vendas, adrenalina, granadas…
- **Mochila:** casillas para lo que encuentras.
- **Bolsillo seguro:** 1–2 casillas que no se pierden al morir.

## Objetos

- **Armas** y **accesorios de armas** (mira, cargador, silenciador…).
- **Ropa y armaduras.**
- **Consumibles:** comida, vendas, adrenalina, granadas.
- **Cosas cotidianas** (tostadora, radio, tuberías, ropa vieja…) que se desmontan en materiales básicos: madera, metal, piezas, tela, productos químicos, electrónica…

## Base principal: edificios (propuesta)

Cada uno en su parcela, con niveles 1–3:

- **Taller:** desmontar objetos y fabricar lo básico. Es el primero.
- **Armería:** fabricar y mejorar armas y accesorios.
- **Zona médica:** vendas, botiquines y adrenalina; curarte entre salidas.
- **Huerto y cocina:** comida.
- **Granja de animales:** comida y materiales (cuero, huevos…).
- **Garaje:** vehículos para llegar a zonas lejanas o salir más rápido.
- **Almacén:** más espacio para guardar.
- **Defensas:** muros, torretas y trampas para los asaltos (lo que ya existe).

## Qué se reutiliza de lo que hay

- Motor de simulación, render isométrico por plantas, luz y noche, sonido y música.
- Zombies (todos los tipos y el jefe), armas, golpes, rebuscar y vehículos.
- Defensas y construcción, para la base y los asaltos.
- Personajes con ventaja, aspectos, logros y menús.
- El pueblo actual puede ser la primera zona.

## Plan por fases (propuesta)

- **A. Núcleo de la salida (hecha, 8-12-2026).** Una zona (el pueblo actual), temporizador, puntos de salida, horda final, morir pierde lo que llevas, y volver a una base sencilla con lo traído.
- **B. Inventario y objetos.** Mochila por casillas, 2 armas, uso rápido, bolsillo seguro, objetos cotidianos y desmontar en materiales.
- **C. Base principal.** Mapa de la base con parcelas, el taller y el almacén; guardar entre partidas.
- **D. Fabricar.** Recetas en el taller, la armería y la zona médica; huerto, cocina y granja.
- **E. Más zonas.** Hospital, comisaría, granja y polígono, cada una con su peligro y su botín.
- **F. Asaltos a la base.** Horda cada pocas salidas, con las defensas de ahora.
- **G. Multijugador.** Salas por código, base compartida.

## Dudas abiertas (se repasan una a una antes de cada fase)

- Duración de cada salida: ¿fija por zona (5, 7 o 10 min) o la eliges?
- ¿Hambre y sed como barras que bajan, o la comida solo cura y da ventajas?
- La granja y el huerto, ¿producen por cada salida que haces o con el tiempo real?
- ¿Qué se gana con cada nivel de cada edificio?
- ¿Cada cuántas salidas hay asalto, y se avisa antes?
- ¿Qué pasa con los vehículos: se encuentran en la zona, o se fabrican en el garaje?
