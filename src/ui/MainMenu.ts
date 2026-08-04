export class MainMenu {
  private container: HTMLElement;
  private onPlay: () => void;

  constructor(onPlay: () => void) {
    this.onPlay = onPlay;
    this.container = document.createElement('div');
    this.container.id = 'main-menu';
    this.container.className = 'screen';
    this.render();
  }

  mount(): void {
    document.body.appendChild(this.container);
  }

  unmount(): void {
    this.container.remove();
  }

  private render(): void {
    this.container.innerHTML = `
      <div class="landing">
        <div class="landing-atmosphere" aria-hidden="true"></div>
        <header class="landing-brand">
          <p class="landing-kicker">AUTOMATION // PYTHON</p>
          <h1 class="landing-title">BotCraft</h1>
          <p class="landing-tagline">Coltiva. Programma. Espandi.</p>
        </header>

        <button type="button" class="landing-cta" id="btn-play-farm">
          <span class="landing-cta-label">Entra nel campo</span>
          <span class="landing-cta-hint">Compra macchine · pianta · raccogli</span>
        </button>

        <footer class="landing-foot">
          <span>v0.1.0</span>
          <span class="landing-sep">·</span>
          <span>Prototipo</span>
        </footer>
      </div>
    `;

    this.container.querySelector('#btn-play-farm')!.addEventListener('click', () => {
      this.onPlay();
    });
  }
}
