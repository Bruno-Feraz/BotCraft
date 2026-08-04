import type { Game } from '../game/Game';
import { commandLabel } from '../game/Game';
import { FACING_LABEL } from '../core/types';
import { SEEDS } from '../farming/seeds';
import type { SeedDef } from '../farming/types';

function hexColor(n: number): string {
  return `#${n.toString(16).padStart(6, '0')}`;
}

function ruleText(seed: SeedDef): string {
  const r = seed.rule;
  if (r.type === 'none') return 'Nessuna regola';
  return r.label;
}

export function bindUi(game: Game, onBackToMenu?: () => void): void {
  const panel = document.getElementById('robot-panel')!;
  const dragHandle = document.getElementById('robot-popup-drag')!;
  const gameArea = document.getElementById('game-area')!;
  const robotName = document.getElementById('robot-name')!;
  const robotStats = document.getElementById('robot-stats')!;
  const queueEl = document.getElementById('command-queue')!;
  const boltDisplay = document.getElementById('bolt-display')!;
  const pythonStatus = document.getElementById('python-status')!;
  const levelDisplay = document.getElementById('level-display')!;
  const hint = document.getElementById('hint')!;
  const editor = document.getElementById('python-editor') as HTMLTextAreaElement;
  const compileError = document.getElementById('compile-error')!;
  const btnCompile = document.getElementById('btn-compile') as HTMLButtonElement;
  const seedSelector = document.getElementById('seed-selector')!;
  const seedHint = document.getElementById('seed-hint')!;
  const actionToast = document.getElementById('action-toast')!;
  const overlay = document.getElementById('modal-overlay')!;
  const modalTitle = document.getElementById('modal-title')!;
  const modalBody = document.getElementById('modal-body')!;

  const btnPlay = document.getElementById('btn-play')!;
  const btnPause = document.getElementById('btn-pause')!;
  const btnBackMenu = document.getElementById('btn-back-menu') as HTMLButtonElement;

  let editingRobotId: string | null = null;
  let popupUserMoved = false;
  let dragging = false;
  let dragOffsetX = 0;
  let dragOffsetY = 0;

  btnCompile.addEventListener('click', async () => {
    const ok = await game.compileSelected(editor.value);
    if (ok) hint.textContent = 'Compilato · premi Play';
  });

  document.getElementById('btn-clear-queue')!.addEventListener('click', () => {
    game.clearCommands();
  });

  document.getElementById('btn-close-robot')!.addEventListener('click', (e) => {
    e.stopPropagation();
    game.selectRobot(null);
  });

  editor.addEventListener('input', () => {
    game.saveSelectedScript(editor.value);
  });

  editor.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      btnCompile.click();
    }
  });

  btnPlay.addEventListener('click', () => game.play());
  btnPause.addEventListener('click', () => game.pause());
  document.getElementById('btn-reset')!.addEventListener('click', () => game.reset());

  if (onBackToMenu) {
    btnBackMenu.addEventListener('click', () => onBackToMenu());
  }

  document.getElementById('btn-info')!.addEventListener('click', () => {
    openInfo();
  });

  document.getElementById('btn-market')!.addEventListener('click', () => {
    openMarket();
  });

  document.getElementById('modal-close')!.addEventListener('click', () => {
    overlay.classList.add('hidden');
  });

  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) overlay.classList.add('hidden');
  });

  // Drag popup
  dragHandle.addEventListener('pointerdown', (e) => {
    if ((e.target as HTMLElement).closest('.robot-popup-close')) return;
    dragging = true;
    popupUserMoved = true;
    const rect = panel.getBoundingClientRect();
    dragOffsetX = e.clientX - rect.left;
    dragOffsetY = e.clientY - rect.top;
    dragHandle.setPointerCapture(e.pointerId);
    panel.classList.add('dragging');
    e.preventDefault();
  });

  dragHandle.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const areaRect = gameArea.getBoundingClientRect();
    let x = e.clientX - areaRect.left - dragOffsetX;
    let y = e.clientY - areaRect.top - dragOffsetY;
    const clamped = clampPopup(x, y);
    panel.style.left = `${clamped.x}px`;
    panel.style.top = `${clamped.y}px`;
    panel.style.right = 'auto';
    panel.style.bottom = 'auto';
  });

  const endDrag = (e: PointerEvent) => {
    if (!dragging) return;
    dragging = false;
    panel.classList.remove('dragging');
    try {
      dragHandle.releasePointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
  };

  dragHandle.addEventListener('pointerup', endDrag);
  dragHandle.addEventListener('pointercancel', endDrag);

  function clampPopup(x: number, y: number): { x: number; y: number } {
    const aw = gameArea.clientWidth;
    const ah = gameArea.clientHeight;
    const pw = panel.offsetWidth || 320;
    const ph = panel.offsetHeight || 360;
    return {
      x: Math.max(8, Math.min(x, aw - pw - 8)),
      y: Math.max(8, Math.min(y, ah - Math.min(ph, ah - 16) - 8)),
    };
  }

  function placePopupNearRobot(): void {
    const robot = game.selected;
    if (!robot || popupUserMoved) return;

    const pos = game.getRobotCanvasPos(robot);
    const pw = panel.offsetWidth || 320;
    const ph = panel.offsetHeight || 360;
    // Accanto al robot (destra), un po' sopra
    let x = pos.x + 36;
    let y = pos.y - ph * 0.35;

    // Se esce a destra, metti a sinistra
    if (x + pw > gameArea.clientWidth - 8) {
      x = pos.x - pw - 36;
    }
    const clamped = clampPopup(x, y);
    panel.style.left = `${clamped.x}px`;
    panel.style.top = `${clamped.y}px`;
    panel.style.right = 'auto';
    panel.style.bottom = 'auto';
  }

  function openInfo(): void {
    modalTitle.textContent = 'Info colture';
    const seeds = game.availableSeeds();
    modalBody.innerHTML = `
      <p class="modal-lead">Ogni piastra è una zolla di terra. Stadi: <strong>piantato</strong> → <strong>crescita</strong> → <strong>cresciuto</strong>. Solo da cresciuto <code>harvest()</code> assegna punti.</p>
      <div class="info-seed-list">
        ${seeds
          .map((s) => {
            return `
          <article class="info-seed-card">
            <header>
              <h3>${s.name}</h3>
              <span class="info-prices">compra ${s.buyCost} · vende ${s.sellValue}</span>
            </header>
            <p>${s.description}</p>
            <p class="info-rule">Regola: ${ruleText(s)}</p>
            <div class="stage-swatches">
              <span><i style="background:${hexColor(s.colors.planted)}"></i> Piantato</span>
              <span><i style="background:${hexColor(s.colors.growing)}"></i> Crescita</span>
              <span><i style="background:${hexColor(s.colors.grown)}"></i> Cresciuto</span>
            </div>
          </article>`;
          })
          .join('')}
      </div>
    `;
    overlay.classList.remove('hidden');
  }

  function openMarket(): void {
    modalTitle.textContent = 'Mercato';
    renderMarketBody();
    overlay.classList.remove('hidden');
  }

  function renderMarketBody(): void {
    const seeds = game.availableSeeds();
    const expandCost = game.fieldExpandCost();
    const canExpand = game.canExpandField();
    const canAffordExpand = game.bolts >= expandCost;
    const units = game.unitShop();
    modalBody.innerHTML = `
      <p class="modal-lead">Punti: <strong>${game.bolts}</strong> · Campo: <strong>${game.farm.width}×${game.farm.height}</strong> · Macchine: <strong>${game.robots.length}</strong></p>

      <div class="market-section">
        <h3 class="market-section-title">Macchinari</h3>
        <div class="market-list">
          ${units
            .map((u) => {
              const canBuy = game.bolts >= u.cost;
              return `
            <div class="market-row">
              <div class="market-info">
                <strong>${u.name}</strong>
                <span>${u.description}</span>
                <span>posseduti: ${u.owned} · prossimo: ${u.cost} pt</span>
              </div>
              <button type="button" class="market-buy" data-unit="${u.kind}" ${canBuy ? '' : 'disabled'}>
                Compra
              </button>
            </div>`;
            })
            .join('')}
        </div>
      </div>

      <div class="market-section">
        <h3 class="market-section-title">Espansione campo</h3>
        <div class="market-row market-row-expand">
          <div class="market-info">
            <strong>Allarga campo +1</strong>
            <span>${canExpand ? `Diventa ${game.farm.width + 1}×${game.farm.height + 1} · costo ${expandCost} pt` : `Massimo raggiunto (${game.farm.width}×${game.farm.height})`}</span>
          </div>
          <button type="button" class="market-buy" id="btn-expand-field" ${canExpand && canAffordExpand ? '' : 'disabled'}>
            Allarga
          </button>
        </div>
      </div>

      <div class="market-section">
        <h3 class="market-section-title">Semi</h3>
        <div class="market-list">
          ${seeds
            .map((s) => {
              const canBuy = game.bolts >= s.buyCost;
              return `
            <div class="market-row">
              <div class="market-info">
                <strong>${s.name}</strong>
                <span>inv: ${game.seedCount(s.id)} · costo ${s.buyCost} · vendita ${s.sellValue}</span>
              </div>
              <button type="button" class="market-buy" data-seed="${s.id}" ${canBuy ? '' : 'disabled'}>
                Compra
              </button>
            </div>`;
            })
            .join('')}
        </div>
      </div>
    `;
    document.getElementById('btn-expand-field')?.addEventListener('click', () => {
      game.expandField();
      renderMarketBody();
    });
    modalBody.querySelectorAll<HTMLButtonElement>('.market-buy[data-unit]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const kind = btn.dataset.unit as 'drone' | 'rover';
        await game.buyUnit(kind);
        renderMarketBody();
      });
    });
    modalBody.querySelectorAll<HTMLButtonElement>('.market-buy[data-seed]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.seed!;
        game.buySeed(id, 1);
        renderMarketBody();
      });
    });
  }

  let lastActionSeq = -1;
  let lastSeedKey = '';
  let toastTimer: ReturnType<typeof setTimeout> | null = null;

  function inventoryKey(): string {
    return (
      game.selectedSeed +
      '|' +
      game.availableSeeds().map((s) => `${s.id}:${game.seedCount(s.id)}`).join(',')
    );
  }

  function refreshSeeds(): void {
    const key = inventoryKey();
    if (key === lastSeedKey) return;
    lastSeedKey = key;

    const seeds = game.availableSeeds();
    seedSelector.innerHTML = '';
    for (const s of seeds) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'seed-btn' + (game.selectedSeed === s.id ? ' active' : '');
      btn.innerHTML = `
        <span class="seed-swatch" style="background:${hexColor(s.colors.grown)}"></span>
        <span class="seed-meta">
          <strong>${s.name}</strong>
          <small>×${game.seedCount(s.id)}</small>
        </span>
      `;
      btn.addEventListener('click', () => game.setSelectedSeed(s.id));
      seedSelector.appendChild(btn);
    }

    const active = SEEDS[game.selectedSeed];
    seedHint.textContent = active
      ? `${active.name}: ${ruleText(active)} · vendita ${active.sellValue} pt`
      : '';
  }

  function showToast(msg: string): void {
    actionToast.textContent = msg;
    actionToast.classList.remove('hidden', 'toast-out');
    actionToast.classList.add('toast-in');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      actionToast.classList.remove('toast-in');
      actionToast.classList.add('toast-out');
    }, 1800);
  }

  function updateQueueHighlight(): void {
    const robot = game.selected;
    if (!robot || robot.commands.length === 0) return;
    const activeIdx =
      game.state !== 'idle' ? robot.commandIndex % robot.commands.length : -1;
    const slots = queueEl.querySelectorAll('.cmd-slot');
    slots.forEach((el, i) => {
      el.classList.toggle('active', i === activeIdx);
    });
  }

  function rebuildQueue(): void {
    const robot = game.selected;
    if (!robot) return;
    queueEl.innerHTML = '';
    if (robot.commands.length === 0) {
      queueEl.innerHTML =
        '<p class="empty-queue">Nessun comando — scrivi Python e premi Compila</p>';
      return;
    }
    robot.commands.forEach((cmd, i) => {
      const row = document.createElement('div');
      row.className = 'cmd-slot';
      row.innerHTML = `<span class="idx">${i + 1}.</span> ${commandLabel(cmd.type)}`;
      queueEl.appendChild(row);
    });
    updateQueueHighlight();
  }

  const render = () => {
    boltDisplay.textContent = `⚡ ${game.bolts} pt`;
    levelDisplay.textContent = `Livello: ${game.levelName}`;

    if (game.pythonStatus === 'loading') {
      pythonStatus.textContent = 'Python: caricamento…';
    } else if (game.pythonStatus === 'ready') {
      pythonStatus.textContent = 'Python: pronto';
    } else {
      pythonStatus.textContent = 'Python: errore';
    }

    btnPlay.classList.toggle('active', game.state === 'running');
    btnPause.classList.toggle('active', game.state === 'paused');
    btnCompile.disabled = game.pythonStatus !== 'ready' || game.compiling;
    btnCompile.textContent = game.compiling ? 'Compilazione…' : '⚙ Compila';

    if (game.lastCompileError) {
      compileError.textContent = game.lastCompileError;
      compileError.classList.remove('hidden');
    } else {
      compileError.classList.add('hidden');
      compileError.textContent = '';
    }

    if (game.actionSeq !== lastActionSeq && game.lastActionMsg) {
      lastActionSeq = game.actionSeq;
      showToast(game.lastActionMsg);
    }

    refreshSeeds();

    const robot = game.selected;
    if (!robot) {
      panel.classList.add('hidden');
      editingRobotId = null;
      popupUserMoved = false;
      hint.textContent = 'Mercato → compra rover/semi · poi programma';
      return;
    }

    const switched = editingRobotId !== robot.id;
    if (switched) {
      popupUserMoved = false;
      editor.value = robot.script;
      editingRobotId = robot.id;
    }

    panel.classList.remove('hidden');
    hint.textContent = `${robot.name} · ${robot.commands.length}/${robot.maxCommands} comandi`;
    robotName.textContent = robot.name;
    robotStats.textContent = `Pos (${robot.gridX},${robot.gridY}) · Dir ${FACING_LABEL[robot.facing]} · Mem ${robot.commands.length}/${robot.maxCommands}`;

    if (switched || !popupUserMoved) {
      requestAnimationFrame(() => placePopupNearRobot());
    }

    if (switched || queueEl.querySelectorAll('.cmd-slot').length !== robot.commands.length) {
      rebuildQueue();
    } else {
      updateQueueHighlight();
    }
  };

  game.subscribe(render);
  setInterval(() => {
    if (game.state !== 'running') return;
    boltDisplay.textContent = `⚡ ${game.bolts} pt`;
    if (game.selected) {
      const r = game.selected;
      robotStats.textContent = `Pos (${r.gridX},${r.gridY}) · Dir ${FACING_LABEL[r.facing]} · Mem ${r.commands.length}/${r.maxCommands}`;
      updateQueueHighlight();
    }
    if (game.actionSeq !== lastActionSeq && game.lastActionMsg) {
      lastActionSeq = game.actionSeq;
      showToast(game.lastActionMsg);
      refreshSeeds();
    }
  }, 200);
  render();
}
