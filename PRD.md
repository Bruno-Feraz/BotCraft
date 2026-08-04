# Product Requirements Document — BotCraft

**Versione:** 1.0  
**Data:** 2026-08-03  
**Stato:** Draft attivo — MVP in sviluppo  
**Nome progetto:** BotCraft (temporaneo)

---

## 1. Panoramica del prodotto

| Campo | Valore |
|-------|--------|
| Genere | Strategia / Programmazione / Automation |
| Piattaforma | Web (HTML5) — Desktop (Linux/Windows) in seguito |
| Visuale | 2D isometrica |
| Target | Appassionati di puzzle, automazione e gestione risorse |

### Visione

I giocatori non controllano i robot in tempo reale: li programmano in **Python**. Lo script viene compilato in una coda di azioni che il robot esegue in loop. L’obiettivo è ottimizzare il codice per massimizzare la produzione (farming) o sopravvivere alle ondate (combattimento), guadagnando valuta per espandere la flotta.

---

## 2. Meccaniche core

Il gameplay ha due fasi:

1. **Programmazione** — pausa/strategia: seleziona robot, scrivi/modifica lo script Python, compilalo.
2. **Esecuzione** — simulazione: i robot eseguono la coda compilata in tempo reale.

### 2.1 Sistema di programmazione (Python)

- **Linguaggio:** Python 3 (runtime in-browser via Pyodide).
- **Modello:** lo script viene eseguito in fase di *compile* e le chiamate API riempiono la coda comandi (limite memoria). La coda gira in loop in esecuzione.
- **Editor:** textarea/code editor per-robot con pulsante Compila.

| Tier | API Python |
|------|------------|
| Base (MVP) | `move_forward()` / `avanti()`, `turn_left()` / `gira_sinistra()`, `turn_right()` / `gira_destra()`, `wait()` / `attendi()` |
| Mid-game (P1) | `collect()` / `raccogli()`, `attack()` / `attacca()`, sensori (`enemy_near()`, `inventory_full()`) |
| Loop | `for` / `range` a compile-time; la coda compilata ripete in esecuzione |

### 2.2 Scenario A — Farming

- **Obiettivo:** raccogliere risorse da nodi sparsi e portarle al deposito centrale.
- **Sfida:** percorsi ottimizzati, collisioni tra robot, throughput massimo.
- **Progressione:** ostacoli, terreni lenti, nodi che si esauriscono.

### 2.3 Scenario B — Wave Defense

- **Obiettivo:** sopravvivere a ondate di nemici per un tempo o fino a wipe.
- **Sfida:** linee di difesa, ritirata se danneggiati, aggiramento.
- **Dinamica:** un errore nello script può distruggere il robot.

### 2.4 Economia e mercato

| Elemento | Dettaglio |
|----------|-----------|
| Valuta | **Bolt** |
| Guadagno | Completamento livelli (velocità/efficienza) + risorse extra in farming |
| Shop — Robot | Unità con stats diverse (veloce/fragile, tank, raccoglitore) |
| Shop — Upgrade | +slot memoria, velocità movimento |
| Shop — Skin | Opzionale (P2) |

---

## 3. Requisiti funzionali

### P0 — MVP (lancio minimo)

- [ ] Griglia isometrica con Z-ordering corretto
- [ ] Click per selezionare un robot
- [ ] Editor Python per-robot + compilazione in coda comandi (Pyodide)
- [ ] Esecuzione in tempo reale della coda
- [ ] Controlli Play / Pause / Reset / velocità (x1, x2, x4)
- [ ] 2 livelli Farming (tutorial + intermedio)
- [ ] 1 livello Combattimento (intro nemici)
- [ ] Mercato base: spendere Bolt per sbloccare un nuovo tipo di robot
- [ ] Persistenza progressi via `localStorage`

### P1 — Avanzato

- [ ] Comandi condizionali IF/ELSE
- [ ] 5+ livelli per scenario
- [ ] Nemici che reagiscono ai robot
- [ ] Statistiche post-partita (cicli, tempo, efficienza)

### P2 — Post-lancio

- [ ] Modalità Sandbox
- [ ] Esporta/importa stringhe di codice
- [ ] Achievement
- [ ] Skin estetici

---

## 4. Requisiti tecnici

| Scelta | Decisione |
|--------|-----------|
| Engine | **PixiJS v8** |
| Linguaggio gioco | **TypeScript** |
| Linguaggio robot | **Python 3** (Pyodide) |
| Bundler | **Vite** |
| Stato | Game loop con `update` / `render` separati |
| Salvataggio | `localStorage` (web); JSON file (desktop, futuro) |

### Proiezione isometrica

```
screenX = (gridX - gridY) * (tileWidth / 2)
screenY = (gridX + gridY) * (tileHeight / 2)
```

### Struttura cartelle target

```
src/
  core/          # loop, coordinate, eventi
  world/         # griglia, tiles, entità
  robots/        # robot, comandi, executor
  scenarios/     # farming, combat, livelli
  economy/       # bolt, shop, inventari
  ui/            # HUD, pannello robot, shop
  assets/        # sprite / placeholder grafici
```

---

## 5. UX / Interfaccia

### HUD

- **Alto sinistra:** Bolt, livello corrente, obiettivo
- **Basso centro:** Play · Pause · Reset · Velocità
- **Centro:** area di gioco isometrica

### Pannello robot (lato destro, a selezione)

- Lista comandi (icone + testo breve)
- Evidenza del comando in esecuzione
- Slot memoria residui
- Stats robot (HP, velocità, inventario)

---

## 6. Roadmap MVP

| Fase | Focus |
|------|--------|
| 1 — Prototipo | Setup, griglia isometrica, movimento robot, coda comandi |
| 2 — Core loop | Farming base, raccolta, deposito, UI programmazione |
| 3 — Combat + shop | Nemici semplici, economia Bolt, mercato |
| 4 — Livelli + polish | 3 farming + 2 combat, asset, bilanciamento |

---

## 7. Rischi

| Rischio | Mitigazione |
|---------|-------------|
| Linguaggio troppo complesso | Icone chiare, code corte nei primi livelli |
| Performance isometrica | Sprite sheet, culling off-screen |
| Bilanciamento robot | Playtest iterativo sui livelli |

---

## 8. Criteri di successo MVP

1. Un giocatore può programmare un robot, avviare la simulazione e vedere i comandi eseguiti.
2. Completare un livello farming e guadagnare Bolt.
3. Acquistare un secondo tipo di robot dal mercato.
4. Completare un livello di combattimento introduttivo.

---

## 9. Fuori scope (MVP)

- Multiplayer
- Editor livelli in-game
- Physics realistiche
- Audio avanzato (SFX minimi ok in polish)
- Mobile touch ottimizzato (nice-to-have)
