# Scavenger Z

(Antes «ZombiesParty»; el repositorio y el guardado conservan ese nombre.)

Juego de navegador cooperativo de supervivencia a oleadas de zombies, con vista isométrica. El diseño está en [GDD.md](GDD.md).

## Arrancar

```powershell
npm install
npm run dev
```

Abre http://localhost:5180.

- `npm run build`: comprueba los tipos y genera `dist/`.
- `npm run typecheck`: solo comprueba los tipos.

## Estructura

- `src/sim/`: la simulación (reglas, mapa, zombies, oleadas). Sin Phaser ni DOM, para poder ejecutarla en el servidor (Colyseus) cuando llegue el multijugador. Avanza con `World.step(dt, entradas)` y emite eventos.
- `src/client/`: el dibujado con Phaser (proyección isométrica; gráficos provisionales generados por código: `textures.ts`, `props.ts` para vehículos y objetos, `walls.ts` para las paredes, `defenses.ts` para las defensas) y el HUD en HTML con minimapa.

En desarrollo, `window.game` da acceso al juego desde la consola (`game.scene.getScene('Game').world`).

## Controles

- `WASD` o flechas: moverse.
- Ratón: apuntar. Clic: disparar. `Q` o la rueda: cambiar de arma de fuego (pistola, escopeta, rifle; cada una con su munición).
- `F`: cambiar de arma cuerpo a cuerpo. `G`: soltarla para que la coja un compañero. Se desgastan con cada golpe y se reparan en el banco de trabajo; el bate no se rompe.
- `Espacio` o clic derecho: golpe cuerpo a cuerpo (rompe cajas, muebles, vallas, árboles y arbustos para sacar materiales).
- `E` (mantener): rebuscar en coches, autobuses, motos, surtidores y cofres (los cofres pueden tener armas). Se corta si te golpean o te alejas.
- Al empezar solo se construye la barricada. Las demás defensas se desbloquean con planos (hojas azules) que salen al romper objetos.
- `B`: modo construcción. `1`–`7`: barricada, muro de metal, puerta, pinchos, torreta, trampa de fuego, banco de trabajo. Clic: construir, o reparar una defensa (recargar torretas con tus balas y trampas de fuego con gasolina; en el banco de trabajo, reparar tus armas). Clic derecho: derribar una defensa (sin daños devuelve todo el material; dañada, la parte proporcional). `Esc`: salir del modo construcción.
- `Esc` (fuera del modo construcción): pausa, con opciones para continuar, reiniciar en la misma base o volver al menú. La partida también se pausa sola si cambias de pestaña.
