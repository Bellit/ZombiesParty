# Scavenger Z (antes ZombiesParty): giro a extracción (borrador, 8-12-2026)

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

- **Menú:** dificultad, personaje, salir a saquear (se elige zona en el mapa), la base y el almacén. El asedio (las oleadas de antes) se quitó: lo sustituyen los asaltos a la base (ver REVISAR 105).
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
- **Mochilas (cambiadas tras el repaso del 8-12-2026):** cinco tipos; todas menos la riñonera tienen niveles 1–3, se encuentran ya con su nivel y se mejoran en el taller. El bolsillo seguro depende de la mochila.
  - Riñonera (gratis): 6 casillas, 2 de uso rápido, 1 de bolsillo, 20 kg.
  - Bolsa de deporte (muchas casillas): 10/13/16 casillas, 2/2/3 de uso rápido, 1 de bolsillo, 30/38/46 kg.
  - Mochila táctica (uso rápido): 7/8/10 casillas, 4/5/5 de uso rápido, 1/1/2 de bolsillo, 25/30/35 kg.
  - Mochila de excursionista (bolsillo seguro): 8/10/12 casillas, 2/3/3 de uso rápido, 2/3/4 de bolsillo, 35/45/55 kg.
  - Maleta militar (munición): 7/9/11 casillas, 2/3/3 de uso rápido, 1 de bolsillo y una cartuchera de 3/4/6 casillas solo para munición, 30/38/46 kg.
  - Dónde: bolsa de deporte I en coches, autobuses y armarios; táctica I, deporte II, militar I y excursionista I en cofres; militar I y II y táctica II en cajas de metal; las de nivel 3, muy de vez en cuando, solo en cajas de metal.
  - Mejorar en el taller: a nivel 2, 20 tela y 10 metal (taller 1); a nivel 3, 40 tela, 25 metal y 5 electrónica (taller 2).
  - Las mochilas escolares y de montaña de antes pasan a bolsa de deporte I y excursionista II.
- **Pilas por casilla:** 120 balas, 40 cartuchos, 40 de rifle; 50 de madera, metal o tela; 20 de electrónica, gasolina o químicos; 3 latas, 5 frutas, 4 vendas, 2 adrenalinas, 3 granadas. Las armas, la ropa y las mochilas, una por casilla.
- **Peso:** la riñonera aguanta 20 kg, la escolar 35 y la de montaña 55. Hasta el 70 % vas normal; a partir de ahí, cada vez más lento, hasta ir al 60 % de velocidad con la mochila al tope. Al tope ya no coges nada más. Ejemplos: madera y metal 0,5 kg; tela 0,1; electrónica 0,2; chaleco 4; batería de coche 4; escopeta 3. El peso sale en la barra de abajo (en amarillo si vas lento), en la mochila, en la ventana de rebuscar y en el equipo.
- **La munición y los materiales se gastan de la mochila:** disparar quita balas de ahí y el coche de la salida se lleva su gasolina de ahí.
- **En la mano:** un arma de fuego y una cuerpo a cuerpo, más el bate de repuesto. Las armas que encuentras van a la mochila y se cambian con Tab (la cuerpo a cuerpo va a la mano si solo llevas el bate).
- **Uso rápido (teclas 1–5, o clic):** lata (25 de vida en 5 s), fruta (10 en 3 s), venda (35 de golpe tras 2,5 s; un golpe la corta), adrenalina (+35 % de velocidad 12 s) y granada (se lanza hacia el cursor hasta 8 m; mecha de 1,2 s; se ve el círculo de la explosión). Comer o vendarse te frena a la mitad, y disparar lo corta.
- **Ropa:** chaqueta (cuerpo, −15 % de daño), chaleco (cuerpo, −35 %) y casco (cabeza, −20 %); como mucho −60 %. Cada golpe la gasta hasta que se rompe. Si tienes el hueco libre, te la pones al cogerla.
- **Bolsillo seguro:** 1 casilla. Si mueres, es lo único que vuelve.
- **Mochila abierta (Tab):** lo que llevas en la mano y puesto, uso rápido, mochila y bolsillo. Clic para elegir una casilla y clic en otra para moverla; doble clic para usar; clic derecho para soltar. La partida no se para.
- **Arrastrar y soltar (9-12-2026):** con el ratón se arrastra todo. Entre casillas: se mueve, se junta con la misma pila o se cambia por lo que haya (uso rápido solo admite consumibles). A «Arma», «Cuerpo a cuerpo», «Cabeza», «Cuerpo» o «Mochila»: te lo pones y lo que llevabas pasa a esa casilla. Desde lo puesto a una casilla vacía: te lo quitas (el arma de fuego solo se cambia por otra). Lo de la ventana de rebuscar también se arrastra a una casilla concreta.
- **Ventana del suelo:** al abrir la mochila sale a su izquierda la ventana «En el suelo» (marrón, con borde discontinuo) con lo que hay tirado a tu alrededor (2,2 casillas). Se arrastra a la mochila o se coge con un clic; si lo sueltas sobre una casilla ocupada, lo de esa casilla se queda en el suelo. Lo que arrastras a esta ventana lo sueltas. Lo que sueltas a propósito no se vuelve a recoger solo hasta que te alejas.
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

- **Experiencia (solo en las salidas):** zombie 4, corredor 5, explosivo 6, escupidor 7, bruto 20, bruto gigante 80; rebuscar algo por primera vez 2 (forzar una caja de metal, 5); desmontar un trasto 3; llegar a una salida 40. Sale flotando en morado («+4 exp»). Solo cuenta si vuelves con vida: si mueres, se pierde la de esa salida (al subir de nivel en plena salida, el aviso lo recuerda).
- **Niveles:** del 1 al 2 hacen falta 100; cada nivel pide 50 más que el anterior (150, 200…). Cada nivel da un punto de habilidad. Al subir sale «¡Nivel N!» en plena salida.
- **Habilidades** (3 niveles cada una; solo cuentan en las salidas, el asedio sigue con sus mejoras por bajas):
  - Manos rápidas: rebuscas un 15 / 30 / 45 % más rápido.
  - Sigilo: rebuscar y romper cosas se oye un 25 / 45 / 60 % menos.
  - Mula de carga: la mochila aguanta un 15 / 30 / 45 % más de peso.
  - Aguante: +10 / 20 / 30 de vida.
  - Primeros auxilios: comida y vendas curan un 20 / 40 / 60 % más, y te vendas antes.
  - Manitas: desmontar trastos en la salida con doble clic en la mochila. Nivel 1: la mitad de los materiales, 4 s y ruido a 6 casillas cada segundo; nivel 2: tres cuartos, 3 s y ruido a 4; nivel 3: todo, 2,5 s y ruido a 2.
- **Dónde se gastan:** tarjeta «Habilidades» en el menú de salidas, con la barra de experiencia y un «+» en cada una. La pantalla final dice cuánta experiencia has ganado y si has subido de nivel. Botón «Repartir de nuevo» gratis.

## Fase C y D (primera parte): base y fabricar, cómo quedó (8-12-2026, rehecho tras el repaso)

- **Pantalla «Base»:** tarjeta en el menú de salidas. Cada edificio tiene su parcela fija y niveles 1–3. Cuestan mucho: el botón «Aportar lo que tengo» mete lo que haya en el almacén (hasta lo que falte) y el nivel sube al completar todo. Se ve lo aportado de cada material con su barra.
- **Taller:** 150 madera y 50 metal (el primero, más barato para empezar): desmontar trastos y mejorar mochilas a nivel 2. Nivel 2 (500 madera, 300 metal, 60 electrónica): 1 material más al desmontar y mochilas a nivel 3. Nivel 3 (1000 madera, 600 metal, 150 electrónica, 80 químicos): reparar del todo las armas cuerpo a cuerpo del almacén.
- **Almacén:** sin construir caben 40 casillas; nivel 1 (300 madera, 50 metal) 70; nivel 2 (600, 200) 110; nivel 3 (1000, 500) 160. Cada pila empezada o llena ocupa una casilla, y cada objeto con desgaste, otra. Al volver, lo que no cabe espera en una **pila junto a la puerta** de la base (la pantalla final lo dice). Mientras quede algo en la pila no se puede volver a salir: con <kbd>E</kbd> en la pila (o al intentar salir) se abre su pantalla, donde se guarda lo que quepa o se tira, y se hace sitio desmontando trastos (con taller) o tirando casillas del almacén.
- **Ordenar el almacén (desde el principio):** con <kbd>E</kbd> delante de la parcela del almacén se abre su pantalla: todo lo guardado **en casillas, como la mochila**: se arrastra una casilla a otra para moverla, juntarla con la misma pila o cambiarlas; con un clic se elige y sale un selector de cantidad (−, número, +, «Todo») para **separar** parte de una pila en otra casilla (150 balas → 130 y 20), **tirar** solo esa parte o **desmontar** solo esa parte (con taller). El botón «Ordenar por tipos» lo recoloca todo (materiales, munición, consumibles, armas, ropa, mochilas, planos, trastos) con las pilas juntas. Separar ocupa una casilla más. Lo que entra o sale por otras pantallas respeta la colocación: lo nuevo completa primero las pilas a medias y luego va a huecos; también enseña la pila si hay algo, y tiene un botón para construir o ampliar el edificio. Mientras el almacén no está construido, lo que guardas está **en cajas amontonadas** en su parcela: más cajas cuanto más lleno está.
- **Mesa de trabajo:** con el taller construido hay una mesa de trabajo dentro. Con <kbd>E</kbd> junto a ella salen los trastos del almacén que se pueden desmontar y lo que da cada uno (con el taller a nivel 2, uno más del primer material); se elige cuántos desmontar de cada uno (selector de cantidad).
- **Zona médica:** nivel 1 (250 madera, 120 tela): fabricar vendas y 1 venda cada vez que vuelves. Nivel 2 (400, 250 tela, 60 químicos): 2 vendas. Nivel 3 (700, 400 tela, 150 químicos, 50 electrónica): fabricar adrenalina; 2 vendas y 1 adrenalina.
- **Huerto:** 200 madera: 2 frutas cada vez que vuelves; nivel 2 (400 madera, 80 metal, 40 químicos): 3 frutas y 1 lata; nivel 3 (800, 200, 100): 4 frutas y 2 latas.
- **Armería:** nivel 1 (300 madera, 250 metal, 40 electrónica): balas y cartuchos; machete y hacha de sus planos. Nivel 2 (400, 500, 100, 60 químicos): granadas, chaqueta, balas de rifle; escopeta de su plano. Nivel 3 (600, 1000, 200, 150): casco y chaleco; rifle de su plano.
- **Recetas:** venda (3 tela), adrenalina (4 químicos, 2 electrónica), 20 balas (2 metal, 1 químicos), 8 cartuchos (3 metal, 1 químicos), granada (3 metal, 3 químicos), 8 balas de rifle (4 metal, 2 químicos) al momento. Machete (12 metal, 2 madera), hacha (15 metal, 10 madera), chaqueta (12 tela, 2 metal), escopeta (40 metal, 10 madera, 5 electrónica), casco (15 metal, 4 tela), chaleco (30 metal, 15 tela, 5 químicos) y rifle (60 metal, 15 madera, 10 electrónica) se encargan y están listos al volver de la siguiente salida.
- **Planos de armas:** machete y hacha en cofres; escopeta y rifle en cajas de metal. Al volver con uno, se aprende para siempre.
- Lo producido y los encargos salen en la pantalla final. La producción solo llega si vuelves con vida; los encargos, siempre.
- Parcelas vacías para lo que vendrá: cocina y granja, garaje y defensas.
- **Mapa de la base:** «Ir a la base» (menú) y «Volver a la base» (al acabar una salida) llevan a un recinto vallado de 36 × 32 casillas con 8 parcelas a los lados de un camino. Arriba, taller, almacén, zona médica y armería; abajo, huerto y tres parcelas para más adelante. Lo construido se ve: los edificios con paredes y tejado (chapa, ladrillo, blanco y piedra), el huerto con un frutal más por nivel; cada nivel se nota además en el edificio: a nivel 1 paredes lisas y una cosa fuera, a nivel 2 ventanas y otra más, a nivel 3 chimenea, farol junto a la puerta y una tercera (chatarra, cajas o maquinaria según el edificio); lo vacío, una losa de cemento con su nombre. Con <kbd>E</kbd> delante de una parcela se abre su tarjeta (aportar, fabricar, mejorar mochilas); con <kbd>E</kbd> en la puerta de abajo, el equipo para salir a saquear. Sin zombies ni reloj; no se dispara ni se golpea. <kbd>Esc</kbd>: menú.

## Fase E1: misiones en el pueblo, cómo quedó (9-12-2026)

- **Misiones ocultas:** el pueblo tiene 20; en cada salida se activan 5 al azar. Cada una tiene su **pista** escondida en algo que se rebusca (lejos del sitio de la misión): al encontrarla sale un aviso con el texto (una nota, un walkie, una invitación de boda…) y la misión aparece en la lista, con una **«!» rosa** encima del sitio y un punto rosa en el minimapa.
- **Tipos:** traer un objeto de misión escondido en un sitio (insulina del súper, foto de las casas, llaves del taller, diario de la iglesia, cinta de los pisos, anillo de la casa azul, caja de la gasolinera, carta del granero), que cuenta al llegar a una salida con él; llegar a un sitio (iglesia, último piso del bloque, comisaría); cazar un zombi duro con nombre (el carnicero del súper, la novia de la iglesia, el mecánico, el atleta de la gasolinera; 5 veces la vida normal, en rojo y con su nombre encima); matar N zombis (15 cualquiera, 4 corredores); rebuscar N cosas (3 coches, 3 estanterías, 3 frutales).
- **Premio:** experiencia al cumplirla (se pierde si mueres, como toda la de la salida) y objetos al volver (al almacén, o a la pila si no caben). Los objetos de misión no se guardan.
- **Historia del pueblo (3 pasos, uno por salida):** 1) subir al último piso del bloque de pisos (se ve la antena de la comisaría); 2) traer la radio de la policía de la comisaría (habla de un mapa en el granero); 3) traer el mapa del granero, que guarda «El granjero». Al terminarla se abre la granja (la zona llegará en E2). Siempre está activa, en amarillo en la lista; el paso actual sale en la tarjeta del pueblo del menú.
- **Eventos al azar (1 de cada 3 salidas):** un **bruto acorazado** con nombre que deja una caja de metal al morir; una **manada de 7 corredores** que llega a los dos minutos hacia donde estés; o una **caja de suministros** (de metal) soltada por un avión, marcada en naranja. Se avisa al empezar.
- **Lista de misiones** bajo la vida: historia (★), descubiertas (!) con su estado, cumplidas (✓), cuántas faltan por descubrir y el evento.

## Fase E2 (primera parte): la granja y el mapa de zonas, cómo quedó (9-12-2026)

- **Mapa de zonas:** con <kbd>E</kbd> en la puerta de la base (o «Salir a saquear» en el menú) sale un mapa con la base y las cinco zonas unidas por el camino de la historia: pueblo, granja, polígono, comisaría central y hospital. Las abiertas, con borde amarillo (★ donde sigue la historia); las cerradas, con candado y «se abre al terminar la historia de…»; las que aún no existen, «próximamente». Al elegir una se ve su duración, botín, peligro y el paso de la historia; luego, el equipo («Salir a la granja»).
- **Zonas:** pueblo 7 min, granja 7, polígono 8, comisaría 9, hospital 10. Cada una con más peso de un tipo de zombi (granja: corredores ×3, que salen desde el primer minuto) y botín extra en todo lo que se rebusca (granja: comida, tela y fruta).
- **La granja (64 × 64):** carretera al norte, caminos de tierra y un patio central con la casona (con chimenea), el establo y el cobertizo de herramientas; al oeste el gallinero y el invernadero, al sureste la casa del capataz; cuatro campos arados vallados con hileras de cultivo, frutales al este y bosque en los bordes. Suelo nuevo: tierra y campo arado. Salidas por la carretera, por el camino del sur y por las sendas del este y del oeste, y el coche.
- **Misiones de la granja:** 20 propias (vacuna del establo, cuaderno del capataz, llave del tractor, miel, peluche, recetario, huevos; ir al invernadero, al establo o a casa del capataz; cazar al granjero furioso, la lechera, el espantapájaros o el capataz; matar 6 corredores o 18 zombis; rebuscar frutales, máquinas, baúles o armarios).
- **Historia de la granja:** 1) llegar a la casona; 2) traer el walkie del establo; 3) traer las semillas del invernadero, que guarda «La jardinera». Al terminarla se abre el polígono (llegará en la siguiente parte).
- La historia se guarda por zona; la tarjeta del menú dice en qué zona y paso vas.

## Fase E2 (segunda parte): el polígono, cómo quedó (9-12-2026)

- **El polígono (72 × 72, 8 minutos):** dos carreteras en cruz con explanadas de asfalto; la nave del noroeste y la del noreste (pasillos de estanterías altas, máquinas, cajas de metal y bidones), las oficinas, el taller de camiones (al sureste), un aparcamiento de camiones y una zona de contenedores. Al suroeste, un **desguace** vallado con un **laberinto de coches apilados** (con varios caminos y entradas al norte y al este); en los callejones sin salida hay chatarra, bidones, cajas o algún coche.
- **Objetos nuevos:** **bidón rojo**: se rompe de un par de tiros o golpes y explota (radio 2,4; mucho daño a zombis, 40 a ti si estás cerca, y revienta los bidones de al lado en cadena); hace mucho ruido. **Coches apilados**: muro del laberinto que no se rompe; se rebuscan (3 s, algo de ruido) y dan metal, electrónica, tuberías y baterías.
- **Zombis:** explosivos ×3 desde el primer minuto. **Botín extra:** metal, electrónica y algo de químicos.
- **Misiones:** 20 propias (llave de la carretilla, albaranes, manifiesto, caja de herramientas, cartera del camionero, termo del vigilante; ir al desguace, los contenedores o las naves; cazar al soldador, al camionero, al chatarrero o a la recepcionista; matar 3 explosivos o 20 zombis; rebuscar coches apilados, máquinas, estanterías o cajas de metal).
- **Historia:** 1) las oficinas; 2) traer una batería de camión del desguace; 3) traer los códigos de acceso del taller de camiones, que guarda «El encargado». Abre la comisaría central.
- **Camiones:** el aparcamiento ya tiene camiones de verdad (cabina y remolque, en cuatro colores); se rebuscan (4 s, ruidoso) y dan metal, gasolina y electrónica.

## Fase E2 (tercera parte): la comisaría central, cómo quedó (9-12-2026)

- **La comisaría central (72 × 72, 9 minutos):** una manzana en el centro rodeada por cuatro calles, con tiendas y bloques de pisos al otro lado. En medio, la **comisaría de dos plantas**: abajo, los **calabozos** al oeste (tres celdas y una sala), el **vestíbulo** con el mostrador de recepción, las taquillas y la escalera, y la **armería** al este (cajas de metal y munición al fondo, se entra por el vestuario); arriba, seis **despachos** a los lados de un pasillo. Detrás, un **patio** vallado (paso a la puerta trasera y verja al sur) con **coches patrulla**, **furgones**, barricadas de cajas y el **garaje** de la policía. Entras por una de las cuatro calles; el coche para salir está aparcado por la calle del sur.
- **Vehículos nuevos:** **coche patrulla** (blanco con franja azul y luces en el techo; munición, cartuchos y gasolina) y **furgón policial** (alto, con rejillas; munición, balas de rifle, cartuchos y, con suerte, un chaleco, un casco o una escopeta).
- **Zombis:** brutos ×3 desde el primer minuto, y aquí llevan **chaleco**: 1,6 veces la vida de un bruto normal (se ven azulados). **Botín extra:** munición de pistola, cartuchos y balas de rifle.
- **Misiones:** 20 propias (la placa del agente y las grabaciones, arriba en los despachos; la bolsa de pruebas y las llaves de las celdas en los calabozos; el libro de cuentas de la tienda; las pastillas de la vecina; la emisora de un patrulla; llegar a la armería, al patio, al garaje o a la primera planta; cazar al sargento, al preso de la tres, a la cajera o al portero; matar 3 brutos o 25 zombis; rebuscar coches patrulla, furgones o cajas de metal). Las misiones de traer algo pueden pedir una planta concreta.
- **Historia:** 1) llegar a la armería; 2) traer el registro de salidas de los despachos (primera planta); 3) cazar a «El comisario» en los calabozos (bruto con chaleco y nombre). Abre el hospital.

## Fase E2 (cuarta parte): el hospital, cómo quedó (9-12-2026)

- **El hospital (72 × 72, 10 minutos):** una manzana con calles, tiendas (algunas con vitrinas de medicinas) y bloques de pisos alrededor. En medio, el **hospital de tres plantas** (blanco con franja verde): en la **planta baja**, **urgencias** al oeste (boxes con camilla y una sala con camillas en fila, entrada propia por el oeste), el **vestíbulo** con el mostrador, la sala de espera y la escalera, y la **farmacia** al este (estanterías y vitrinas, puerta propia al este); en la **primera**, **habitaciones** a los dos lados de un pasillo, con camas y muebles; en la **segunda**, los **quirófanos** (tres) y el **almacén de quirófano**, donde está el jefe. Detrás, el **aparcamiento de ambulancias** vallado y el **sótano**: un edificio sin ventanas con el depósito (camillas) y el cuarto del generador; se entra por la rampa del aparcamiento o por la puerta frente a la trasera del hospital. **El sótano está a oscuras:** al entrar se ve como de noche y solo alumbra la linterna. (Va a ras de suelo y no debajo del hospital, porque el juego dibuja las plantas hacia arriba.)
- **Objetos nuevos:** **camilla** (tela, sábanas, vendas, ropa vieja), **vitrina de medicinas** (químicos, vendas, adrenalina, limpiador) y **ambulancia** (químicos, gasolina, vendas, adrenalina, batería).
- **Zombis:** escupidores ×3 y chillones ×1,5. **Botín extra:** vendas, químicos y, rara vez, adrenalina.
- **El doctor (jefe):** un zombi nuevo, más grande que un bruto, con bata manchada, gorro y mascarilla; vida de jefe (unas 25 veces la de un zombi normal). Cuando te ve, cada 13 segundos se para a coger aire (parpadea) y **grita**: llama a 5 corredores que llegan subiendo por las escaleras. Aviso: «¡El doctor llama a sus pacientes!». Hay que matarlo rápido o moverse para no quedar rodeado.
- **Misiones:** 20 propias (antibióticos de la farmacia, el desfibrilador de urgencias, el historial y el osito en las habitaciones, las notas del cirujano en los quirófanos, la emisora de una ambulancia, las bolsas de sangre del sótano, la tarjeta de acceso de recepción; llegar a la farmacia, al sótano, a la primera o a la segunda planta; cazar a la enfermera jefa, al celador, al paciente cero o al conductor; matar 4 escupidores o 30 zombis; rebuscar vitrinas o ambulancias). Los zombis duros de una misión en una planta salen en esa planta.
- **Historia:** 1) llegar a urgencias; 2) traer la llave del generador del sótano (a oscuras); 3) cazar a «El doctor» en los quirófanos. Al terminar aparece la primera superviviente, la doctora Lucía Ferrer, y se anuncia la siguiente fase: **rescatar supervivientes** (con barracones en la base). Las zonas siguen abiertas para saquear.

## Asaltos más llevaderos (9-12-2026)

- **Con lo del almacén:** en el asalto luchas con las armas de fuego del almacén (la mejor con munición, en la mano), toda su munición y las granadas (clic derecho). Lo gastado sale del almacén al acabar. Los materiales para defensas ya salían del almacén.
- **Curarse en el asalto:** sin construir, 1 venda, 2 comida, 3 fruta y 4 adrenalina, del almacén (en el modo construcción, los números siguen eligiendo defensa). Abajo se ve lo que queda; lo usado sale del almacén.
- **Cada 5 salidas** en vez de cada 4.
- **Defensas gratis:** si en la base hay menos de 6 defensas, al empezar el asalto se completan hasta 6 con pinchos y alguna barricada alrededor de la puerta del almacén.

## Recarga, empujón y mejoras de armas (9-12-2026)

- **Muñeco:** con algo en la mano, el cuerpo se pinta sin el brazo que lo sujeta (sin los dos si es a dos manos): ya no parece que tenga tres manos.
- **Cargador y recarga:** cada arma de fuego tiene cargador (pistola 12, revólver 6, subfusil 30, escopeta 6, rifle 5, ballesta 1) y tarda en recargar (1–2 s). La escopeta mete los cartuchos de uno en uno (0,4 s cada uno) y se puede disparar a medias. Recarga sola al vaciarlo si quedan balas; **R** recarga a mano (con lo rebuscado abierto, R coge todo). Cambiar de arma corta la recarga. En el HUD: cargador / total.
- **Empujón:** espacio con el arma de fuego en la mano aparta a los de delante con el arma (poco daño y un pequeño aturdimiento). Nueva habilidad **Empujón** (3 niveles): de 0,9 a 2,5 casillas y más aturdimiento. A brutos, jefes y duros les mueve mucho menos.
- **Sin munición:** no se pasa solo al cuerpo a cuerpo; avisa (rueda para cambiar).
- **Mejoras en la armería:** cada arma de fuego sube por separado cargador (+25 % por nivel), recarga (−15 %) y daño (+10 %), hasta 3 niveles; cada nivel pide la armería a ese nivel y metal y piezas (el daño, también química).

## Arreglos tras jugar (9-12-2026)

- **Ayuda de abajo:** una etiqueta por acción (tecla + qué hace) sobre fondo oscuro, que salta de línea si no cabe. Las teclas ya no llevan la sombra del texto (se veían como letras dobles).
- **Asalto a la base:** la cuadrícula amarilla marca el suelo libre donde se puede construir, las teclas 1–7 eligen defensa y de entrada se elige la primera que puedas pagar.
- **Desguace del polígono:** solo uno de cada ocho montones de coches se rebusca (34 en vez de 308); los demás son pared («coches aplastados»), se ven apagados y casi no se rompen. Hay 5 camiones viejos y la batería de la historia está siempre en uno de ellos.

## Personajes y controles (9-12-2026)

- **Arma en las manos:** el personaje sujeta el arma con el brazo (las de dos manos, escopeta, rifle, subfusil y ballesta, con los dos), con la manga del color de su camiseta.
- **Mano activa:** lleva en la mano el arma de fuego o la de cuerpo a cuerpo. La de cuerpo a cuerpo se ve levantada y barre de arriba abajo al golpear.
- **Mochila a la espalda:** se ve el tipo (riñonera, deportiva, táctica, de montaña, militar) y abulta en tres tamaños según lo llena que va (casillas o peso, lo que sea más).
- **Controles:** clic izquierdo dispara o golpea según lo que haya en la mano; la rueda cambia entre fuego y cuerpo a cuerpo; Q, siguiente arma de fuego; F, siguiente de cuerpo a cuerpo; clic derecho, granada (del uso rápido o, si no hay, de la mochila); espacio, golpe rápido sin cambiar de arma. En el HUD, ▸ marca el arma de la mano.

## Equilibrio (9-12-2026)

Medido sin navegador (todo rebuscado en una salida, media de 4 mapas; zombis en 4 minutos quieto en la entrada).

- **Zombis por zona** (al empezar / nuevos por minuto): pueblo y granja 16/3; polígono y comisaría 18/3; hospital 20/3; centro comercial 24/4; base militar 24/4 con el doble de corredores. La base militar pasa a ser la más dura (hasta 47 zombis a la vez).
- **Base militar:** más cajas de munición, cajas metálicas y cofres (arsenal, hangar, cuarteles, comandancia) y más munición extra: de unas 2000 a unas 3000 balas equivalentes por salida completa.
- **Planos en el polígono:** la palanca y el martillo salían en camiones y chatarra (unos 24 planos por salida completa); ahora casi no salen ahí. Quedan unos 9, sobre todo de las cajas metálicas.
- **Katana:** golpe cada 0,34 s (antes 0,28): 162 de daño por segundo en vez de 196.
- **Comida:** el centro comercial baja de 283 a 161 y la granja sube de 62 a 97 (algo más de comida y fruta extra).

## Mapa de zonas, versión 2 (9-12-2026)

- **Papel más real:** pliegues de doblarlo, bordes gastados, grano, mancha de café, cuadrícula de coordenadas (A–H, 1–5), bosques sombreados a lápiz, curvas de nivel y trazos algo temblones.
- **Cerradas:** tapadas con un papel pegado con cinta y un sello rojo «ZONA RESTRINGIDA».
- **Marcas:** X a rotulador negro en las zonas con la historia terminada; rayitas de cinco en cinco con las salidas hechas a cada zona.
- **Ficha de cartulina** clavada a la derecha del mapa (debajo en pantallas estrechas), a máquina: nombre, peligro en calaveras (1–5), descripción, tiempo, botín, zombis, salidas hechas, el paso de la historia anotado a boli, y el botón de salir. Si está cerrada, sello «Cerrada» y cómo se abre.
- **Debajo del mapa**, clavados en el corcho: la **polaroid** de la zona elegida (foto aérea sacada de su mapa; «?» si está cerrada), un **pósit** amarillo con el paso de la historia y otro rosa con cuántas salidas faltan para el próximo asalto, un **recorte de periódico** cuyo titular cambia según hasta dónde ha llegado la historia, y una hoja de libreta con los **rescatados** (x/10).
- **Movimiento:** la chincheta se levanta al pasar el ratón; al elegir una zona, el mapa se acerca un poco a ella; las zonas abiertas desde la última vez se clavan al abrir el mapa (el hilo rojo se tiende hasta ellas, la chincheta cae y suena un «toc»). Sin animaciones si el sistema pide reducir el movimiento.

## Supervivientes de las zonas nuevas y soldados (9-12-2026)

- **Sara** (dependienta), arriba en la tienda de deportes del centro comercial: 10 casillas más en el almacén.
- **Soldado Iván**, en los cuarteles de la base militar: en los asaltos aguanta el doble y dispara el doble de fuerte; trae 15 balas cada vez que vuelves.
- Barracones: 2 / 4 / 7 / 10 camas (caben los diez).
- En la base militar los zombis van de uniforme de camuflaje con casco; el coronel, con boina roja, galones y medallas.

## Ideas para fases futuras (tras la historia de la comarca)

- **Historias nuevas** que te hagan volver a zonas anteriores, cada una con un número variable de misiones: buscar una cura, el arma definitiva…
- **Bases especializadas** además de la de supervivencia: un centro médico donde se investiga la cura y al que hay que llevar materiales; una base tecnológica que crea infraestructuras o herramientas para ayudar a otras comunidades…
- Están por valorar.

## Mapa de zonas en el corcho y dos zonas nuevas (9-12-2026)

**Mapa de zonas:** un mapa de papel dibujado (río, lago, bosques, carreteras y un boceto de cada sitio) clavado en un corcho con chinchetas. Cada zona es una chincheta con su etiqueta de papel; las abiertas, iluminadas y con chincheta roja (amarilla la de la historia); las cerradas, en sombra, con chincheta gris y candado. Un hilo rojo une tu base y las zonas por las que ya ha pasado la historia. La elegida sale rodeada a rotulador.

**Orden:** pueblo → granja → polígono → comisaría → hospital → **centro comercial** → **base militar**.

| Zona | Cómo es | Zombis | Botín | Historia |
|---|---|---|---|---|
| Centro comercial | Dos plantas: híper, patio de comidas, tiendas, electrónica; arriba ropa, deportes y el cine. Almacén y cine a oscuras. Aparcamiento y muelle de carga. 9 min | muchos corredores y explosivos | comida, ropa, mochilas, electrónica | patio de comidas → llave maestra (almacén) → el vigilante (cine) |
| Base militar | Recinto vallado en el bosque con cuatro puertas: cuarteles, comandancia (2 plantas), patio de armas, hangar, arsenal y búnker a oscuras. 10 min | soldados con chaleco (normales, corredores y brutos aguantan más) | munición, granadas, chalecos, planos | comandancia → llave del búnker (arsenal) → el coronel (jefe, búnker). Cierra la historia |

Cada una con 16 misiones sueltas (traer, llegar, cazar, matar, rebuscar). Las zonas a oscuras pueden ocupar varias plantas (el almacén y el cine encima).

## Armas nuevas (9-12-2026)

| Arma | Cómo es | Munición | Plano (dónde sale) | Se fabrica |
|---|---|---|---|---|
| Revólver | 60 de daño, lento, atraviesa 2 | balas de pistola | coches patrulla y furgones (comisaría) | armería 2 |
| Subfusil | ráfaga: muy rápido, poco preciso, 15 de daño | balas de pistola (gasta mucho) | furgones y cajas metálicas | armería 3 |
| Ballesta | 90 de daño, lenta, **silenciosa** (casi no atrae zombis); 3 de cada 4 virotes se recogen del suelo | virotes (cofres y cajas de munición; 6 virotes por 3 madera y 1 metal en la armería 2) | cofres y armarios (granja) | armería 2 |
| Palanca | 28 de daño, aguanta mucho; **en la mano, abre cofres, cajas metálicas, vitrinas y vehículos en la mitad de tiempo** | — | camiones y chatarra (polígono) | armería 1 |
| Martillo | 50 de daño, lento; **aturde** (casi 1 s sin moverse ni atacar; jefes y élites, 0,3 s) | — | camiones y cofres | armería 1 |
| Katana | 55 de daño, rápida y con buen arco; se gasta antes (45 golpes) | — | cajas metálicas y cofres | armería 3 |

El revólver y el subfusil comparten las balas de la pistola: la cuenta de balas es la misma.

## Cocina y granja, y garaje (9-12-2026)

- **Cocina y granja** (parcela de abajo, tercera): nivel 1 (250 madera, 60 metal) cocina **guisos** (2 latas y 1 fruta: curan 70); nivel 2 (450 madera, 150 metal, 60 tela) **gallinero**: 3 huevos cada vez que vuelves (curan 8); nivel 3 (800 madera, 300 metal, 40 electrónica) **banquete** (2 guisos, 4 huevos y 2 frutas) y 5 huevos al volver. Si sales con un banquete en el almacén, te lo comes antes: +30 de vida máxima esa salida.
- **Garaje** (parcela de abajo, cuarta): nivel 1 (300 madera, 300 metal, 40 electrónica) **coche**, nivel 2 (200 madera, 600 metal, 100 electrónica) **furgoneta**, nivel 3 (1000 metal, 200 electrónica, 80 químicos) **camión**. Se elige en la pantalla de equipo (o a pie). Cada salida gasta gasolina del almacén: 2, 3 o 5.
- **En la salida:** tu vehículo espera aparcado junto a la entrada. Manteniendo E a su lado se abre el **maletero** (10, 20 o 35 casillas): se mete lo de la mochila con un clic y se saca como de cualquier mueble. Su **salida** es la puerta del conductor (el círculo verde a un lado): si sales por ahí, lo del maletero vuelve contigo; si sales por otra salida o mueres, lo del maletero se pierde (el vehículo vuelve igual). Los zombis que andan cerca sin perseguirte, sobre todo los que vienen por un ruido, lo golpean; si lo destrozan, se pierde lo del maletero, deja de ser salida y hay que **repararlo** en el garaje (30 metal, 8 electrónica). Lo de las misiones no se mete en el maletero.
- **Dentro de las zonas de saqueo ya no se conduce:** los coches, motos y furgones son solo para rebuscar; ya no hay salida en coche con gasolina. (En el modo asedio se sigue conduciendo.)

## Asaltos a la base, cómo quedó (9-12-2026)

- **Cuándo:** cada 4 salidas de las que vuelves. Al acabar cada salida, el resumen dice cuántas faltan, y en la base sale «próximo asalto: dentro de N salidas». Al volver de la cuarta, empieza el asalto.
- **Preparar (60 s):** con <kbd>B</kbd> se construyen las defensas de siempre (barricadas, muros, puertas, pinchos, torretas, trampas de fuego…) con los materiales del almacén y los planos que tengas. Lo gastado sale del almacén (también lo de reparar). Las defensas **se quedan** en la base con la vida que les quedó: en la preparación del siguiente asalto las reparas o añades más.
- **Oleadas:** 2 el primer asalto, 3 el segundo y el tercero, y 4 desde el cuarto. Más zombis y más especiales cada asalto. Entran por la puerta de abajo y por dos huecos de la valla, a los lados del camino de arriba. Entre oleadas hay 12 s de respiro.
- **Ladrones:** unos cuatro de cada diez van a la puerta del almacén y, pegados a ella, roban (cada robo se lleva hasta 5 de un montón al azar: materiales, munición, comida o chatarra; nunca armas ni equipo). Si te acercas, se vuelven contra ti. Un aviso dice que te están robando.
- **Supervivientes:** todos disparan desde el camino (pistola). Los zombis también van a por ellos; si caen, quedan heridos hasta el siguiente asalto (no mueren).
- **Ganar:** aguantar todas las oleadas. Premio: balas, metal, electrónica y experiencia (más cada asalto).
- **Perder:** si caes, el asalto acaba y pierdes además una cuarta parte de cada montón del almacén. Los edificios no pierden nivel.

## Supervivientes y barracones, cómo quedó (9-12-2026)

- **Cuándo:** al terminar la historia del hospital, la doctora **Lucía Ferrer** se viene a la base y empiezan los rescates en todas las zonas.
- **Rescatar:** en cada salida, si queda una cama libre y la zona tiene a alguien sin rescatar, una de las pistas escondidas es la suya («Unos golpes en la puerta de la iglesia…»). Al encontrarla, su sitio sale en el mapa. Está encerrado haciendo señas («¡ayuda!»); con <kbd>E</kbd> a su lado **te sigue**: va por donde has pasado (escaleras incluidas) y, si conduces, sube al coche. **Los zombis también van a por él** si lo ven (80 de vida, la lista de misiones la enseña). Si llega contigo a una salida (a menos de 8 casillas, o en el coche), se salva y se queda en la base; si muere, se pierde (puede volver a salir en otra salida). Si mueres tú, no se salva.
- **Quiénes (8):** Lucía (médica, por la historia), Tomás (carpintero, iglesia del pueblo), Pablo (explorador, pisos del pueblo), Carmen (cocinera, casona de la granja), Ramón (mecánico, taller de camiones del polígono), el agente Ruiz (policía, calabozos), Andrés (armero, garaje de la policía) y Nuria (química, farmacia del hospital).
- **Qué hacen (ayuda fija por oficio), cada vez que vuelves de una salida:** Lucía, 3 vendas; Tomás, 15 de madera; Pablo, 2 de gasolina y 6 de tela; Carmen, 2 latas y 2 frutas; Ramón, 4 de electrónica y 6 de metal; Ruiz, 30 balas; Nuria, 6 de químicos; Andrés repara un 25 % las armas cuerpo a cuerpo del almacén. Sale en el resumen al volver.
- **Barracones:** edificio nuevo en la parcela de abajo junto al huerto. Sin construir, dos **tiendas de campaña** (2 camas); nivel 1 (250 madera, 80 tela) 4 camas; nivel 2 (500 madera, 100 metal, 150 tela) 6; nivel 3 (900 madera, 300 metal, 250 tela) 8. Con los barracones llenos no salen más rescates. Su tarjeta dice quién vive y qué hace. Los rescatados **pasean por el camino de la base** con su nombre y oficio encima.

## Nombre, letra y zombi chillón (9-12-2026)

- **Nombre:** el juego pasa a llamarse **Scavenger Z** (el que rebusca entre los restos, con la Z de zombi). El guardado sigue siendo el mismo.
- **Letra:** el título del juego y los de cada pantalla usan **Jersey 15** (sin negrita: solo tiene un grosor) (pixel grueso con letras claras); todo lo demás (textos, menús, avisos y números), **Chakra Petch** (moderna, con esquinas cortadas, muy legible). Primero se probó VT323 para los textos, pero se leía peor.
- **Desgaste:** en todas partes sale en porcentaje de lo que le queda («Hacha 72 %»), también en el almacén.
- **Zombi chillón:** flaco, pálido, con pelo largo y la boca desencajada. Sale desde el minuto 3 de una salida (oleada 3 en asedio). Cuando te ve se para y **coge aire 1,6 s** (tiembla y parpadea en amarillo, con un sonido de aviso): si lo matas antes, no aúlla. Si no, **aúlla**: hace mucho ruido (los zombis de alrededor van a mirar) y **llama a 4 corredores** que aparecen fuera de tu vista y vienen a la carrera hacia donde aulló. Puede volver a aullar a los 25 s. Tiene poca vida (60 % de un zombi normal), pega flojo y da 8 de experiencia.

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
- **E. Más zonas (E1 hecha, 9-12-2026: misiones, historia y eventos en el pueblo; E2 hecha: mapa de zonas, granja, polígono, comisaría central y hospital).** Antes: granja, polígono, comisaría y hospital, cada una con su mapa, sus zombis, su botín, su duración, sus misiones y su parte de la historia. Después: supervivientes rescatados y barracones (hecho, 9-12-2026).
- **F. Asaltos a la base (hecha, 9-12-2026).** Horda cada 4 salidas, con las defensas de ahora.
- **G. Multijugador.** Salas por código, base compartida.

## Dudas abiertas (se repasan una a una antes de cada fase)

- ¿Hambre y sed como barras que bajan, o la comida solo cura y da ventajas?
- La granja y el huerto, ¿producen por cada salida que haces o con el tiempo real?
- ¿Qué se gana con cada nivel de cada edificio?
- ¿Cada cuántas salidas hay asalto, y se avisa antes?
- ¿Qué pasa con los vehículos: se encuentran en la zona, o se fabrican en el garaje?
