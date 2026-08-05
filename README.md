# BotCraft

**Gioca online:** https://bruno-feraz.github.io/BotCraft/

Gioco di strategia/programmazione isometrico 2D: seleziona robottini, scrivi sequenze di comandi, ottimizza farming e difesa.

Vedi [PRD.md](./PRD.md) per requisiti e roadmap.

## Avvio

```bash
npm install
npm run dev
```

## Prototipo attuale (Fase 1)

- Griglia isometrica 8×8 con ostacoli
- 2 robot selezionabili
- **Programmazione in Python** (Pyodide) con API `avanti()`, `gira_sinistra()`, …
- Compila → coda comandi → Play / Pause / Reset / x1–x4
- Loop automatico della coda compilata

### Esempio script

```python
for _ in range(3):
    avanti()
gira_sinistra()
attendi()
```
