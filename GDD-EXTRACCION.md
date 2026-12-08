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

## Fase B1: cómo quedó (8-12-2026)

- **Antes de salir, pantalla «Equipo»:** a la izquierda el almacén, a la derecha lo que te llevas. «Llevar» mete una pila en la mochila, o pone el arma o la ropa en su sitio; un clic en lo que llevas lo devuelve. Lo que te llevas sale del almacén al pulsar «Salir al pueblo».
- **Gratis en cada salida:** pistola, bate, riñonera y 30 balas.
- **Mochilas:** riñonera (6 casillas y 2 de uso rápido), escolar (10 y 3) y de montaña (15 y 5). Las dos grandes se encuentran en coches, autobuses y cofres. Cambiar de mochila pasa todo a la nueva si cabe.
- **Pilas por casilla:** 120 balas, 40 cartuchos, 40 de rifle; 50 de madera, metal o tela; 20 de electrónica, gasolina o químicos; 3 latas, 5 frutas, 4 vendas, 2 adrenalinas, 3 granadas. Las armas, la ropa y las mochilas, una por casilla.
- **Peso:** la riñonera aguanta 20 kg, la escolar 35 y la de montaña 55. Hasta el 70 % vas normal; a partir de ahí, cada vez más lento, hasta ir al 60 % de velocidad con la mochila al tope. Al tope ya no coges nada más. Ejemplos: madera y metal 0,5 kg; tela 0,1; electrónica 0,2; chaleco 4; batería de coche 4; escopeta 3. El peso sale en la barra de abajo (en amarillo si vas lento), en la mochila, en la ventana de rebuscar y en el equipo.
- **La munición y los materiales se gastan de la mochila:** disparar quita balas de ahí y el coche de la salida se lleva su gasolina de ahí.
- **En la mano:** un arma de fuego y una cuerpo a cuerpo, más el bate de repuesto. Las armas que encuentras van a la mochila y se cambian con Tab (la cuerpo a cuerpo va a la mano si solo llevas el bate).
- **Uso rápido (teclas 1–5, o clic):** lata (25 de vida en 5 s), fruta (10 en 3 s), venda (35 de golpe tras 2,5 s; un golpe la corta), adrenalina (+35 % de velocidad 12 s) y granada (se lanza hacia el cursor hasta 8 m; mecha de 1,2 s; se ve el círculo de la explosión). Comer o vendarse te frena a la mitad, y disparar lo corta.
- **Ropa:** chaqueta (cuerpo, −15 % de daño), chaleco (cuerpo, −35 %) y casco (cabeza, −20 %); como mucho −60 %. Cada golpe la gasta hasta que se rompe. Si tienes el hueco libre, te la pones al cogerla.
- **Bolsillo seguro:** 1 casilla. Si mueres, es lo único que vuelve.
- **Mochila abierta (Tab):** lo que llevas en la mano y puesto, uso rápido, mochila y bolsillo. Clic para elegir una casilla y clic en otra para moverla; doble clic para usar; clic derecho para soltar. La partida no se para.
- **Rebuscar (mantener E) en coches, autobuses, motos, surtidores y cofres:** se abre una ventana con lo que hay y eliges qué coger (clic, o R para todo). Lo que dejes se queda dentro y puedes volver. Lo que se rompe a golpes (cajas, muebles, chatarra, árboles…) suelta las cosas al suelo, y se recogen solas si caben.
- **Mochila llena:** lo que no cabe se queda en el suelo y avisa.
- **Objetos nuevos:** tela y químicos (materiales); lata, fruta, venda, adrenalina y granada; trastos para desmontar (tostadora, radio, sábanas, tubería, batería de coche, productos de limpieza, ropa vieja, herramientas viejas).
- **Desmontar:** en la pantalla «Equipo», botón «Desmontar» en cada trasto del almacén. Ejemplo: radio → 3 de electrónica y 1 de metal.
- **Al volver:** todo lo que llevas va al almacén, menos las 30 balas gratis (se descuentan). Si mueres, solo lo del bolsillo.
- **Iconos:** en pixel art, en la mochila, la ventana de rebuscar, el equipo y en el suelo.
- **Guardados antiguos:** el almacén de la fase A se pasa solo al nuevo (recursos, munición y armas).

## Fase B2: cómo quedó (8-12-2026)

- **Sitios nuevos donde rebuscar (mantener E), con su tiempo y su ruido cada segundo:**
  - Armario 2,5 s, se oye a 3 casillas: tela, ropa vieja, sábanas; rara vez chaqueta, casco o mochila escolar.
  - Sofá 1,5 s, a 2: tela; a veces una bala, comida o una venda.
  - Televisión 2 s, a 3: electrónica, algo de metal y alguna radio.
  - Estantería 1,5 s, a 2: comida, fruta, vendas, productos de limpieza; rara vez adrenalina.
  - Máquina (expendedora o lavadora) 3,5 s, a 7: metal y electrónica; a veces comida, batería o herramientas.
  - Árbol frutal 2 s, a 1: 2–4 frutas.
  - Escombros 4 s, a 5: madera y metal, y trastos (tuberías, herramientas, radios, tostadoras…).
  - Caja de metal 5 s, a 9: munición, granadas, adrenalina, vendas, herramientas; rara vez chaleco.
  Coches y autobuses se oyen a 3, motos y surtidores a 2, cofres a 3. Si se oye a 6 o más, el aviso dice «(hace ruido)».
- **Dónde están:** las casas y cada planta de los pisos tienen armario, sofá y tele; la gasolinera, 2 estanterías y una máquina; el súper, 6 estanterías y 2 máquinas; el taller, 3 cajas de metal y 2 máquinas; la comisaría, 2 cajas de metal; el granero, una.
- **Casas derrumbadas:** tres (oeste, centro y noreste), con trozos de pared bajos y rotos, 5 escombros y algún armario o sofá.
- **Árboles frutales:** dos en cada jardín vallado.
- **Cajas de madera:** las de siempre, se abren a golpes.

## Experiencia y habilidades: cómo quedó (8-12-2026)

- **Experiencia (solo en las salidas):** zombie 4, corredor 5, explosivo 6, escupidor 7, bruto 20, bruto gigante 80; rebuscar algo por primera vez 2 (forzar una caja de metal, 5); desmontar un trasto 3; llegar a una salida 40. Sale flotando en morado («+4 exp»). Se guarda siempre, también si mueres.
- **Niveles:** del 1 al 2 hacen falta 100; cada nivel pide 50 más que el anterior (150, 200…). Cada nivel da un punto de habilidad. Al subir sale «¡Nivel N!» en plena salida.
- **Habilidades** (3 niveles cada una; solo cuentan en las salidas, el asedio sigue con sus mejoras por bajas):
  - Manos rápidas: rebuscas un 15 / 30 / 45 % más rápido.
  - Sigilo: rebuscar y romper cosas se oye un 25 / 45 / 60 % menos.
  - Mula de carga: la mochila aguanta un 15 / 30 / 45 % más de peso.
  - Aguante: +10 / 20 / 30 de vida.
  - Primeros auxilios: comida y vendas curan un 20 / 40 / 60 % más, y te vendas antes.
  - Manitas: desmontar trastos en la salida con doble clic en la mochila. Nivel 1: la mitad de los materiales, 4 s y ruido a 6 casillas cada segundo; nivel 2: tres cuartos, 3 s y ruido a 4; nivel 3: todo, 2,5 s y ruido a 2.
- **Dónde se gastan:** tarjeta «Habilidades» en el menú de salidas, con la barra de experiencia y un «+» en cada una. La pantalla final dice cuánta experiencia has ganado y si has subido de nivel.

## Fase C (primera parte): cómo quedó (8-12-2026)

- **Pantalla «Base»:** tarjeta nueva en el menú de salidas. Cada edificio tiene su parcela fija y sube del nivel 1 al 3 pagando con materiales del almacén (en rojo lo que falta). Las parcelas de lo que vendrá (almacén, armería, cocina y granja, garaje, defensas) salen vacías.
- **Taller:** nivel 1 (10 madera, 5 metal): desmontar trastos en la base; sin taller, el botón «Desmontar» del equipo está apagado. Nivel 2 (20 madera, 15 metal, 5 electrónica): 1 material más por trasto. Nivel 3 (30 madera, 30 metal, 10 electrónica, 5 químicos): reparar del todo las armas cuerpo a cuerpo del almacén.
- **Zona médica:** cada vez que vuelves de una salida, 1 venda (15 madera, 10 tela); 2 vendas (20 madera, 20 tela, 5 químicos); 2 vendas y 1 adrenalina (30 madera, 30 tela, 15 químicos, 5 electrónica).
- **Huerto:** cada vez que vuelves, 2 frutas (15 madera); 3 frutas y 1 lata (25 madera, 5 metal, 3 químicos); 4 frutas y 2 latas (40 madera, 10 metal, 8 químicos).
- Lo que producen sale en la pantalla final de la salida y va al almacén. Si mueres, no producen.

## Fase D (primera parte): cómo quedó (8-12-2026)

- **Fabricar en el taller** (en la pantalla «Base», debajo de las parcelas), con materiales del almacén:
  - Taller 1: venda (3 tela); 20 balas (2 metal, 1 químicos).
  - Taller 2: 8 cartuchos (3 metal, 1 químicos); granada (3 metal, 3 químicos); chaqueta (12 tela, 2 metal).
  - Taller 3: 8 balas de rifle (4 metal, 2 químicos); adrenalina (4 químicos, 2 electrónica); casco (15 metal, 4 tela).
- Lo que pide más nivel de taller sale apagado con «Taller N»; lo que falta, en rojo.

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
- **B1. Inventario y objetos (hecha, 8-12-2026).** Mochila por casillas, armas en la mano, uso rápido, ropa, bolsillo seguro, ventana de rebuscar, equipo antes de salir y desmontar en la base.
- **B2. Más sitios donde rebuscar (hecha, 8-12-2026).** Armarios, estanterías, televisiones, sofás, máquinas, árboles frutales y casas derrumbadas, cada uno con su tiempo y su ruido; cajas de madera que se abren a golpes y de metal que hay que forzar.
- **Experiencia y habilidades (hecha, 8-12-2026).** Subir de nivel y ganar habilidades: desmontar durante la salida (con ruido y menos material), abrir cajas haciendo menos ruido…
- **C. Base principal (primera parte hecha, 8-12-2026: pantalla de la base con taller, zona médica y huerto).** Mapa de la base con parcelas, el taller y el almacén; guardar entre partidas.
- **D. Fabricar (primera parte hecha, 8-12-2026: recetas del taller).** Recetas en el taller, la armería y la zona médica; huerto, cocina y granja.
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
