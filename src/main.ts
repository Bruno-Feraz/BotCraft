import { Application } from 'pixi.js';
import { Game } from './game/Game';
import { bindUi } from './ui/bindUi';
import { preloadPython } from './python/runtime';
import { MainMenu } from './ui/MainMenu';

let app: Application | null = null;
let game: Game | null = null;

async function initGame(): Promise<void> {
  const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
  const area = document.getElementById('game-area')!;

  if (!app) {
    app = new Application();
    await app.init({
      canvas,
      resizeTo: area,
      backgroundAlpha: 0,
      antialias: true,
      resolution: Math.min(window.devicePixelRatio || 1, 2),
      autoDensity: true,
    });
  }

  if (game) {
    game.destroy();
  }

  game = new Game(app, 'farm');
  bindUi(game, () => {
    hideGame();
    const menu = new MainMenu(async () => {
      menu.unmount();
      showGame();
      await initGame();
    });
    menu.mount();
  });

  try {
    await game.init();
    game.fitCamera();
  } catch (err) {
    console.error('Game init failed:', err);
    throw err;
  }

  try {
    await preloadPython();
    game.setPythonStatus('ready');
  } catch (err) {
    console.error('Pyodide load failed:', err);
    game.setPythonStatus('error');
  }
}

function showGame(): void {
  document.getElementById('app')!.classList.remove('hidden');
}

function hideGame(): void {
  document.getElementById('app')!.classList.add('hidden');
}

async function main(): Promise<void> {
  const menu = new MainMenu(async () => {
    menu.unmount();
    showGame();
    await initGame();
  });
  menu.mount();
}

main().catch((err) => {
  console.error('BotCraft failed to start:', err);
});

(window as any).game = () => game;
