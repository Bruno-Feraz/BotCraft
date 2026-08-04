import type { PyodideInterface } from 'pyodide';
import type { Command, CommandType } from '../core/types';

const VALID: ReadonlySet<string> = new Set([
  'move_forward',
  'turn_left',
  'turn_right',
  'wait',
  'plant',
  'harvest',
  'collect',
  'attack',
]);

const API_BOOTSTRAP = `
def move_forward():
    _bot_emit("move_forward")

def turn_left():
    _bot_emit("turn_left")

def turn_right():
    _bot_emit("turn_right")

def wait():
    _bot_emit("wait")

def plant():
    _bot_emit("plant")

def harvest():
    _bot_emit("harvest")

def collect():
    _bot_emit("harvest")

def attack():
    _bot_emit("attack")

# alias italiani
avanti = move_forward
gira_sinistra = turn_left
gira_destra = turn_right
attendi = wait
pianta = plant
raccogli = harvest
attacca = attack
`;

let pyodideReady: Promise<PyodideInterface> | null = null;

type LoadPyodideFn = (config?: { indexURL?: string }) => Promise<PyodideInterface>;

async function importLoadPyodide(): Promise<LoadPyodideFn> {
  const mod = await import(/* @vite-ignore */ `${import.meta.env.BASE_URL}pyodide/pyodide.mjs`);
  return mod.loadPyodide as LoadPyodideFn;
}

export function preloadPython(): Promise<PyodideInterface> {
  if (!pyodideReady) {
    pyodideReady = (async () => {
      const loadPyodide = await importLoadPyodide();
      return loadPyodide({
        indexURL: `${import.meta.env.BASE_URL}pyodide/`,
      });
    })();
  }
  return pyodideReady;
}

export interface CompileResult {
  ok: true;
  commands: Command[];
}

export interface CompileError {
  ok: false;
  error: string;
}

export type CompileOutcome = CompileResult | CompileError;

/**
 * Esegue lo script Python in sandbox: le chiamate API riempiono la coda comandi.
 * Il loop di gioco ripete automaticamente la coda — evita `while True` nello script.
 */
export async function compileRobotScript(
  source: string,
  maxCommands: number,
): Promise<CompileOutcome> {
  const code = source.trim();
  if (!code) {
    return { ok: true, commands: [] };
  }

  try {
    const py = await preloadPython();
    const commands: Command[] = [];

    const emit = (type: string) => {
      if (!VALID.has(type)) {
        throw new Error(`Comando sconosciuto: ${type}`);
      }
      if (commands.length >= maxCommands) {
        throw new Error(
          `Memoria piena (max ${maxCommands}). Riduci i cicli for o spezza la logica.`,
        );
      }
      commands.push({ type: type as CommandType });
    };

    let ops = 0;
    const guardedEmit = (type: string) => {
      ops += 1;
      if (ops > maxCommands * 4) {
        throw new Error(
          'Troppe operazioni in compile. Evita while True: la coda gira già in loop.',
        );
      }
      emit(type);
    };

    py.globals.set('_bot_emit', guardedEmit);
    await py.runPythonAsync(API_BOOTSTRAP);
    await py.runPythonAsync(code);

    return { ok: true, commands };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return { ok: false, error: cleanPyError(message) };
  }
}

function cleanPyError(message: string): string {
  const lines = message
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  const last = lines[lines.length - 1] ?? message;
  return last.replace(/^Error:\s*/i, '');
}

export const DEFAULT_SCRIPT = `# Farming — pianta e raccogli
# plant() usa il seme selezionato nel pannello
# harvest() raccoglie solo se cresciuto

for _ in range(2):
    avanti()
pianta()
attendi()
attendi()
attendi()
raccogli()
gira_destra()
`;

export const TUTORIAL_SCRIPT = `# Tutorial — muoviti e pianta grano
avanti()
avanti()
pianta()
attendi()
attendi()
attendi()
attendi()
raccogli()
`;
