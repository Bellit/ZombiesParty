import '@fontsource/jersey-15/400.css';
import '@fontsource/chakra-petch/400.css';
import '@fontsource/chakra-petch/600.css';
import '@fontsource/chakra-petch/700.css';
import './style.css';
import Phaser from 'phaser';
import { GameScene } from './client/GameScene';
import { Hud } from './client/hud';
import { installHiScale } from './client/pixel';

async function boot(): Promise<void> {
  // Esperar a la fuente para que los textos de Phaser no salgan con la de reserva.
  await Promise.race([
    Promise.all([document.fonts.load('400 16px "Chakra Petch"'), document.fonts.load('700 16px "Chakra Petch"'), document.fonts.load('400 16px "Jersey 15"')]),
    new Promise((r) => setTimeout(r, 1500)),
  ]);

  installHiScale();
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game',
    backgroundColor: '#141821',
    pixelArt: true,
    roundPixels: true,
    scale: {
      mode: Phaser.Scale.RESIZE,
      width: window.innerWidth,
      height: window.innerHeight,
    },
    // El HUD debe existir antes de que arranque la escena.
    callbacks: { preBoot: (g) => g.registry.set('hud', new Hud()) },
    scene: [GameScene],
  });
  // Acceso para depurar desde la consola, solo en desarrollo.
  if (import.meta.env.DEV) (window as unknown as { game: Phaser.Game }).game = game;
}

void boot();
