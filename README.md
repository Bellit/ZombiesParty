# ZombiesParty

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
- `src/client/`: el dibujado con Phaser (proyección isométrica, gráficos provisionales generados por código en `textures.ts`) y el HUD en HTML.

En desarrollo, `window.game` da acceso al juego desde la consola (`game.scene.getScene('Game').world`).

## Controles

- `WASD` o flechas: moverse.
- Ratón: apuntar. Clic: disparar.
- `Espacio` o clic derecho: golpe cuerpo a cuerpo (rompe cajas, coches y muebles para sacar materiales).
- Al empezar solo se construye la barricada. Las demás defensas se desbloquean con planos (hojas azules) que salen al romper objetos.
- `B`: modo construcción. `1`–`5`: barricada, muro de metal, puerta, pinchos, torreta. Clic: construir, o reparar una defensa (y recargar torretas con tu munición). Clic derecho: derribar una defensa (sin daños devuelve todo el material; dañada, la parte proporcional). `Esc`: salir.
