/**
 * Kids games — three real, playable games (P0-10 §6):
 *
 * 1. حديقة القيم (memory): value + symbol pairs from a platform-authored,
 *    12-item value list. No fabricated religious text — the values are the
 *    ordinary ethical vocabulary the platform already teaches, and the
 *    symbols are generic decorative glyphs, never sacred images.
 * 2. بيت الحكمة (puzzle): click-to-swap 3×3 tiles of an inline SVG
 *    arabesque (ornament and calligraphy-like curves only — no depiction).
 * 3. قافلة النور (runner): a gentle canvas lane run collecting water, dates
 *    and stars, pausing at three value stations whose questions come from
 *    the SAME governed quiz service as KidsQuizGarden (buildKidsQuiz over
 *    real Quran chapter metadata) — no invented facts.
 *
 * Every game has a real win condition, a restart, and local-only progress
 * persisted under its own key. Same accessible modal contract as
 * ColoringStudio / KidsQuizGarden (focus entry, trap, Escape, restore).
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Check, RefreshCw, Star, X } from "lucide-react";
import { getQuranChapters, type QuranChapter } from "@/services/quranService";
import { recordKidsActivityCompletion } from "@/core/kids-progress";
import { buildKidsQuiz, type KidsQuizQuestion } from "@/visual-golden/services/kids-quiz";
import styles from "./unique.module.css";
import gameStyles from "./KidsGames.module.css";

/* ---------------------------------------------------------------------------
 * Shared dialog shell
 * ------------------------------------------------------------------------- */

const FOCUSABLE_SELECTOR = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  '[tabindex]:not([tabindex="-1"])',
].join(",");

function getFocusableElements(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
    (element) => !element.hidden && element.getAttribute("aria-hidden") !== "true",
  );
}

function useDialogFocus(dialogRef: React.RefObject<HTMLDivElement | null>, closeDialog: () => void) {
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const focusFrame = window.requestAnimationFrame(() => {
      const firstFocusable = getFocusableElements(dialog)[0];
      (firstFocusable ?? dialog).focus();
    });
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        closeDialog();
        return;
      }
      if (event.key !== "Tab") return;
      const focusable = getFocusableElements(dialog);
      if (focusable.length === 0) {
        event.preventDefault();
        dialog.focus();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const activeElement = document.activeElement;
      const focusIsOutside = !(activeElement instanceof Node) || !dialog.contains(activeElement);
      if (event.shiftKey && (activeElement === first || focusIsOutside)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    dialog.addEventListener("keydown", handleKeyDown);
    return () => {
      dialog.removeEventListener("keydown", handleKeyDown);
      window.cancelAnimationFrame(focusFrame);
      opener?.focus();
    };
  }, [dialogRef, closeDialog]);
}

function GameShell({
  title,
  subtitle,
  onClose,
  children,
}: {
  title: string;
  subtitle: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const closeDialog = useCallback(() => closeRef.current(), []);
  useDialogFocus(dialogRef, closeDialog);
  return (
    <div className={styles.studio}>
      <div
        ref={dialogRef}
        className={`${styles.board} ${gameStyles.gameBoard}`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
      >
        <div className={styles.studioHead}>
          <h2 className="gold-text">{title}</h2>
          <button type="button" className="btn-outline" onClick={closeDialog} aria-label={`إغلاق ${title}`}>
            <X size={16} /> إغلاق
          </button>
        </div>
        <p className={gameStyles.gameSubtitle}>{subtitle}</p>
        {children}
      </div>
    </div>
  );
}

function localStorageGet(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function localStorageSet(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // progress stays in-memory
  }
}

/* ---------------------------------------------------------------------------
 * Game 1 — حديقة القيم (memory)
 * ------------------------------------------------------------------------- */

/** Platform-authored value vocabulary + generic decorative glyphs. */
const VALUE_PAIRS: Array<{ value: string; glyph: string }> = [
  { value: "الصدق", glyph: "🌿" },
  { value: "الأمانة", glyph: "⚖️" },
  { value: "الرحمة", glyph: "🕊️" },
  { value: "الصبر", glyph: "🪴" },
  { value: "الشكر", glyph: "🍯" },
  { value: "العدل", glyph: "⭐" },
  { value: "الكرم", glyph: "🌙" },
  { value: "التواضع", glyph: "💧" },
  { value: "الطهارة", glyph: "🫧" },
  { value: "الذكر", glyph: "🕌" },
  { value: "صلة الرحم", glyph: "🤝" },
  { value: "حسن الخلق", glyph: "🌷" },
];

const GARDEN_PROGRESS_KEY = "kids-values-garden-v1";

type Difficulty = 3 | 6 | 9; // pairs per board (6 / 12 / 18 cards)

function shuffleDeterministic<T>(items: T[], rng: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

interface GardenCard {
  pairId: number;
  label: string;
  glyph: string;
}

interface GardenBest {
  [pairs: number]: number;
}

function readGardenBest(): GardenBest {
  try {
    return JSON.parse(localStorageGet(GARDEN_PROGRESS_KEY) ?? "{}") as GardenBest;
  } catch {
    return {};
  }
}

export function KidsValuesGarden({ onClose }: { onClose: () => void }) {
  const [difficulty, setDifficulty] = useState<Difficulty>(3);
  const [seed, setSeed] = useState(() => Math.floor(Math.random() * 0x7fffffff));
  const [flipped, setFlipped] = useState<number[]>([]);
  const [matched, setMatched] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);
  const [best, setBest] = useState<GardenBest>(() => readGardenBest());

  const rng = useMemo(() => {
    let state = seed >>> 0;
    return () => {
      state = (state + 0x6d2b79f5) >>> 0;
      let t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }, [seed]);

  const cards = useMemo(() => {
    const chosen = VALUE_PAIRS.slice(0, difficulty);
    const doubled: GardenCard[] = chosen.flatMap((pair, pairId) =>
      [0, 1].map(() => ({ pairId, label: pair.value, glyph: pair.glyph })),
    );
    return shuffleDeterministic(doubled, rng);
  }, [difficulty, rng]);

  const won = matched.length === cards.length && cards.length > 0;

  useEffect(() => {
    if (flipped.length !== 2) return;
    const [a, b] = flipped;
    setMoves((count) => count + 1);
    if (cards[a].pairId === cards[b].pairId) {
      setMatched((current) => [...current, a, b]);
      setFlipped([]);
    } else {
      const timer = window.setTimeout(() => setFlipped([]), 900);
      return () => window.clearTimeout(timer);
    }
  }, [flipped, cards]);

  useEffect(() => {
    if (!won) return;
    recordKidsActivityCompletion("games", "values-garden");
    const next = { ...best };
    if (next[difficulty] === undefined || moves < next[difficulty]) {
      next[difficulty] = moves;
      setBest(next);
      localStorageSet(GARDEN_PROGRESS_KEY, JSON.stringify(next));
    }
  }, [won]);

  const flip = (index: number) => {
    if (flipped.length === 2) return;
    if (flipped.includes(index) || matched.includes(index)) return;
    setFlipped((current) => [...current, index]);
  };

  const restart = (nextDifficulty: Difficulty = difficulty) => {
    setDifficulty(nextDifficulty);
    setSeed(Math.floor(Math.random() * 0x7fffffff));
    setFlipped([]);
    setMatched([]);
    setMoves(0);
  };

  return (
    <GameShell
      title="حديقة القيم"
      subtitle="اقلب البطاقات وجد كل قيمة مع رمزها — ثلاثة مستويات، وأقل عدد نقلات يُحفظ على هذا الجهاز."
      onClose={onClose}
    >
      <div className={gameStyles.gameToolbar}>
        {([3, 6, 9] as Difficulty[]).map((pairs) => (
          <button
            key={pairs}
            type="button"
            className={`${gameStyles.levelButton} ${difficulty === pairs ? gameStyles.levelOn : ""}`}
            onClick={() => restart(pairs)}
            aria-pressed={difficulty === pairs}
          >
            {pairs * 2} بطاقة
          </button>
        ))}
        <button type="button" className={gameStyles.restartButton} onClick={() => restart()}>
          <RefreshCw size={14} aria-hidden /> إعادة
        </button>
        <span className={gameStyles.gameStat} aria-live="polite">
          نقلات: {moves}
          {best[difficulty] !== undefined ? ` · أفضل: ${best[difficulty]}` : ""}
        </span>
      </div>

      {won ? (
        <p className={gameStyles.winBanner} role="status" data-visual="kids-values-garden-win">
          <Check size={16} aria-hidden /> أحسنت! أكملت الحديقة في {moves} نقلة.
        </p>
      ) : null}

      <div
        className={gameStyles.memoryGrid}
        style={{ gridTemplateColumns: `repeat(${difficulty === 3 ? 3 : difficulty === 6 ? 4 : 6}, minmax(0, 1fr))` }}
        role="grid"
        aria-label="بطاقات القيم"
      >
        {cards.map((card, index) => {
          const revealed = flipped.includes(index) || matched.includes(index);
          return (
            <button
              key={`${seed}-${index}`}
              type="button"
              className={`${gameStyles.memoryCard} ${revealed ? gameStyles.memoryRevealed : ""} ${
                matched.includes(index) ? gameStyles.memoryMatched : ""
              }`}
              onClick={() => flip(index)}
              data-testid="values-card"
              data-pair-id={card.pairId}
              aria-label={revealed ? card.label : "بطاقة مقلوبة"}
            >
              {revealed ? (
                <span className={gameStyles.memoryFace}>
                  <span aria-hidden>{card.glyph}</span>
                  {card.label}
                </span>
              ) : (
                <span className={gameStyles.memoryFaceBack} aria-hidden>
                  ✦
                </span>
              )}
            </button>
          );
        })}
      </div>
    </GameShell>
  );
}

/* ---------------------------------------------------------------------------
 * Game 2 — بيت الحكمة (puzzle): click-to-swap arabesque tiles
 * ------------------------------------------------------------------------- */

const WISDOM_PROGRESS_KEY = "kids-wisdom-house-v1";

/** Deterministic SVG arabesque tile: ornament only, no depiction. */
function WisdomTileArt({ tile }: { tile: number }) {
  const hue = (tile * 47) % 360;
  return (
    <svg viewBox="0 0 100 100" className={gameStyles.wisdomTileArt} aria-hidden="true">
      <rect width="100" height="100" fill={`hsl(${(hue + 160) % 360} 42% 14%)`} />
      <path
        d={`M ${10 + (tile % 3) * 6} ${20 + (tile % 2) * 8} Q 50 ${14 + tile * 2} ${90 - (tile % 2) * 6} 50 T ${12 + tile} 86`}
        fill="none"
        stroke={`hsl(${hue} 55% 62%)`}
        strokeWidth={3}
      />
      <circle cx={25 + (tile % 4) * 12} cy={30 + (tile % 3) * 16} r={6 + (tile % 3) * 2} fill={`hsl(${(hue + 40) % 360} 60% 55%)`} />
      <circle cx={70 - (tile % 3) * 10} cy={72 - (tile % 2) * 14} r={4 + (tile % 2) * 3} fill={`hsl(${(hue + 90) % 360} 55% 60%)`} />
      <text x="50" y="58" textAnchor="middle" fontSize="20" fill={`hsl(${(hue + 120) % 360} 45% 78%)`}>
        {["۞", "❁", "✾", "❖", "✦", "⟡", "◉", "❋", "✧"][tile % 9]}
      </text>
    </svg>
  );
}

export function KidsWisdomHouse({ onClose }: { onClose: () => void }) {
  const [order, setOrder] = useState<number[]>(() => {
    // Start from a shuffled-but-solvable permutation (never the solved board).
    let state = Math.floor(Math.random() * 0x7fffffff) >>> 0;
    const rng = () => {
      state = (state + 0x6d2b79f5) >>> 0;
      let t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    let permutation = shuffleDeterministic([0, 1, 2, 3, 4, 5, 6, 7, 8], rng);
    if (permutation.every((tile, index) => tile === index)) permutation = [1, 0, 2, 3, 4, 5, 6, 7, 8];
    return permutation;
  });
  const [selected, setSelected] = useState<number | null>(null);
  const [moves, setMoves] = useState(0);
  const [best, setBest] = useState<number | null>(() => {
    const raw = Number(localStorageGet(WISDOM_PROGRESS_KEY));
    return Number.isFinite(raw) && raw > 0 ? raw : null;
  });

  const solved = order.every((tile, index) => tile === index) && moves > 0;

  useEffect(() => {
    if (!solved) return;
    recordKidsActivityCompletion("games", "wisdom-house");
    setBest((current) => {
      if (current !== null && current <= moves) return current;
      localStorageSet(WISDOM_PROGRESS_KEY, String(moves));
      return moves;
    });
  }, [solved]);

  const swap = (index: number) => {
    if (selected === null) {
      setSelected(index);
      return;
    }
    if (selected === index) {
      setSelected(null);
      return;
    }
    setOrder((current) => {
      const next = [...current];
      [next[selected], next[index]] = [next[index], next[selected]];
      return next;
    });
    setMoves((count) => count + 1);
    setSelected(null);
  };

  const restart = () => {
    let state = Math.floor(Math.random() * 0x7fffffff) >>> 0;
    const rng = () => {
      state = (state + 0x6d2b79f5) >>> 0;
      let t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    setOrder(shuffleDeterministic([0, 1, 2, 3, 4, 5, 6, 7, 8], rng));
    setSelected(null);
    setMoves(0);
  };

  return (
    <GameShell
      title="بيت الحكمة"
      subtitle="رتّب الزخارف التسعة: انقر قطعة ثم انقر أخرى لتبديل موضعهما. لا صور لأشخاص — زخرفة وأشكال فقط."
      onClose={onClose}
    >
      <div className={gameStyles.gameToolbar}>
        <button type="button" className={gameStyles.restartButton} onClick={restart}>
          <RefreshCw size={14} aria-hidden /> إعادة
        </button>
        <span className={gameStyles.gameStat} aria-live="polite">
          نقلات: {moves}
          {best !== null ? ` · أفضل: ${best}` : ""}
        </span>
      </div>

      {solved ? (
        <p className={gameStyles.winBanner} role="status" data-visual="kids-wisdom-house-win">
          <Check size={16} aria-hidden /> اكتمل بيت الحكمة في {moves} نقلة!
        </p>
      ) : null}

      <div className={gameStyles.wisdomGrid} data-testid="wisdom-grid">
        {order.map((tile, position) => (
          <button
            key={position}
            type="button"
            className={`${gameStyles.wisdomTile} ${selected === position ? gameStyles.wisdomSelected : ""}`}
            onClick={() => swap(position)}
            data-testid="wisdom-tile"
            data-tile={tile}
            aria-label={`قطعة ${position + 1}`}
          >
            <WisdomTileArt tile={tile} />
          </button>
        ))}
      </div>
    </GameShell>
  );
}

/* ---------------------------------------------------------------------------
 * Game 3 — قافلة النور (runner)
 * ------------------------------------------------------------------------- */

const CARAVAN_PROGRESS_KEY = "kids-light-caravan-v1";

interface CaravanItem {
  lane: 0 | 1 | 2;
  z: number; // 0..1000 distance ahead
  kind: "water" | "dates" | "stars";
}

const STATION_POSITIONS = [280, 540, 800];

export function KidsLightCaravan({ onClose }: { onClose: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const closeDialog = useCallback(() => closeRef.current(), []);
  useDialogFocus(dialogRef, closeDialog);

  const [phase, setPhase] = useState<"ready" | "running" | "station" | "won">("ready");
  const [distance, setDistance] = useState(0);
  const [collected, setCollected] = useState({ water: 0, dates: 0, stars: 0 });
  const [questionIndex, setQuestionIndex] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [stationsPassed, setStationsPassed] = useState(0);
  const [quiz, setQuiz] = useState<KidsQuizQuestion[] | null>(null);
  const [quizError, setQuizError] = useState(false);
  const [completions, setCompletions] = useState(() => {
    const raw = Number(localStorageGet(CARAVAN_PROGRESS_KEY));
    return Number.isFinite(raw) && raw > 0 ? raw : 0;
  });

  const TARGET = 1000;

  // Real questions from the governed quiz service (same source as the quiz
  // garden): Quran chapter metadata from the local service, never invented.
  useEffect(() => {
    let cancelled = false;
    getQuranChapters()
      .then((chapters: QuranChapter[]) => {
        if (cancelled) return;
        const built = buildKidsQuiz(chapters, Math.floor(Math.random() * 0x7fffffff));
        setQuiz(built ? built.questions.slice(0, 3) : null);
        setQuizError(!built);
      })
      .catch(() => {
        if (!cancelled) setQuizError(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const runRef = useRef({
    running: false,
    raf: 0,
    last: 0,
    lane: 1,
    distance: 0,
    items: [] as CaravanItem[],
    collected: { water: 0, dates: 0, stars: 0 },
    stationsPassed: 0,
    pendingStation: false,
  });

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    const state = runRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const width = canvas.width;
    const height = canvas.height;
    ctx.fillStyle = "#2a1f14";
    ctx.fillRect(0, 0, width, height);
    // dune bands
    for (let band = 0; band < 5; band += 1) {
      ctx.fillStyle = `hsl(35 40% ${16 + band * 4}%)`;
      ctx.fillRect(0, height * (0.3 + band * 0.14), width, height * 0.14);
    }
    // three lanes
    for (const lane of [0, 1, 2]) {
      const x = width * (0.25 + lane * 0.25);
      ctx.strokeStyle = "rgba(232, 197, 84, 0.35)";
      ctx.setLineDash([10, 12]);
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    // items
    for (const item of state.items) {
      const screenY = height - ((item.z - state.distance) / 300) * height * 0.9;
      if (screenY < -40 || screenY > height + 40) continue;
      const x = width * (0.25 + item.lane * 0.25);
      const glyph = item.kind === "water" ? "💧" : item.kind === "dates" ? "🌴" : "⭐";
      ctx.font = "26px serif";
      ctx.fillText(glyph, x - 12, screenY);
    }
    // camel (a generic animal glyph, never a sacred figure)
    const camelX = width * (0.25 + state.lane * 0.25);
    ctx.font = "40px serif";
    ctx.fillText("🐪", camelX - 20, height * 0.82);
    // progress road
    ctx.fillStyle = "rgba(232, 197, 84, 0.8)";
    ctx.fillRect(0, height - 6, (state.distance / TARGET) * width, 6);
  }, []);

  useEffect(() => {
    draw();
  }, [draw, distance]);

  useEffect(() => {
    if (phase !== "running") return;
    const state = runRef.current;
    state.running = true;
    state.last = performance.now();
    const speedScale = new URLSearchParams(window.location.search).get("kids-game-speed") === "fast" ? 6 : 1;

    const step = (now: number) => {
      if (!state.running) return;
      const delta = Math.min(64, now - state.last);
      state.last = now;
      const nextStation = STATION_POSITIONS[state.stationsPassed];
      if (nextStation !== undefined && state.distance + delta * 0.12 * speedScale >= nextStation) {
        state.distance = nextStation;
        state.pendingStation = true;
      } else {
        state.distance = Math.min(TARGET, state.distance + delta * 0.12 * speedScale);
      }
      // collect items in the camel's lane
      state.items = state.items.filter((item) => {
        if (item.lane === state.lane && Math.abs(item.z - state.distance) < 8) {
          state.collected[item.kind] += 1;
          return false;
        }
        return item.z > state.distance - 10;
      });
      if (state.items.length < 8 && Math.random() < 0.08) {
        const kinds: CaravanItem["kind"][] = ["water", "dates", "stars"];
        state.items.push({
          lane: Math.floor(Math.random() * 3) as 0 | 1 | 2,
          z: state.distance + 260 + Math.random() * 120,
          kind: kinds[Math.floor(Math.random() * kinds.length)],
        });
      }
      setDistance(state.distance);
      setCollected({ ...state.collected });
      draw();

      if (state.pendingStation) {
        state.running = false;
        state.pendingStation = false;
        setPhase("station");
        return;
      }
      if (state.distance >= TARGET) {
        state.running = false;
        recordKidsActivityCompletion("games", "light-caravan");
        setPhase("won");
        setCompletions((count) => {
          const next = count + 1;
          localStorageSet(CARAVAN_PROGRESS_KEY, String(next));
          return next;
        });
        return;
      }
      state.raf = window.requestAnimationFrame(step);
    };
    state.raf = window.requestAnimationFrame(step);
    return () => {
      state.running = false;
      window.cancelAnimationFrame(state.raf);
    };
  }, [phase, draw]);

  const startRun = () => {
    const state = runRef.current;
    if (state.stationsPassed > 0 && state.distance >= TARGET) {
      state.distance = 0;
      state.stationsPassed = 0;
      state.items = [];
      state.collected = { water: 0, dates: 0, stars: 0 };
      setCollected({ water: 0, dates: 0, stars: 0 });
      setStationsPassed(0);
      setQuestionIndex(0);
      setPicked(null);
    }
    setPhase("running");
  };

  const moveLane = (lane: 0 | 1 | 2) => {
    runRef.current.lane = lane;
    draw();
  };

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (phase !== "running") return;
      if (event.key === "ArrowRight") moveLane(Math.min(2, runRef.current.lane + 1) as 0 | 1 | 2);
      if (event.key === "ArrowLeft") moveLane(Math.max(0, runRef.current.lane - 1) as 0 | 1 | 2);
      if (["1", "2", "3"].includes(event.key)) moveLane((Number(event.key) - 1) as 0 | 1 | 2);
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [phase]);

  const question = quiz && questionIndex < quiz.length ? quiz[questionIndex] : null;

  const answer = (optionIndex: number) => {
    if (!question) return;
    setPicked(optionIndex);
  };

  const continueRun = () => {
    const state = runRef.current;
    state.stationsPassed += 1;
    setStationsPassed(state.stationsPassed);
    setQuestionIndex((index) => index + 1);
    setPicked(null);
    setPhase("running");
  };

  return (
    <div className={styles.studio}>
      <div
        ref={dialogRef}
        className={`${styles.board} ${gameStyles.gameBoard}`}
        role="dialog"
        aria-modal="true"
        aria-label="قافلة النور"
        tabIndex={-1}
      >
        <div className={styles.studioHead}>
          <h2 className="gold-text">قافلة النور</h2>
          <button type="button" className="btn-outline" onClick={closeDialog} aria-label="إغلاق قافلة النور">
            <X size={16} /> إغلاق
          </button>
        </div>
        <p className={gameStyles.gameSubtitle}>
          قُد الجمل عبر ثلاثة مسارات، اجمع الماء والتمر والنجوم، وأجب عن محطات القيم. لا خسارة قاسية — النجاح هو إكمال المسار.
        </p>

        <canvas
          ref={canvasRef}
          width={560}
          height={300}
          className={gameStyles.caravanCanvas}
          aria-label="مسار القافلة"
          role="img"
        />

        <div className={gameStyles.gameToolbar}>
          <span className={gameStyles.gameStat} aria-live="polite">
            المسافة: {Math.round((distance / TARGET) * 100)}%
          </span>
          <span className={gameStyles.gameStat}>
            💧 {collected.water} · 🌴 {collected.dates} · ⭐ {collected.stars}
          </span>
          <span className={gameStyles.gameStat}>رحلات مكتملة: {completions}</span>
        </div>

        {phase === "ready" || phase === "won" ? (
          <button type="button" className={gameStyles.startButton} onClick={startRun} data-visual="kids-caravan-start">
            <Star size={15} aria-hidden /> {phase === "won" ? "رحلة جديدة" : "ابدأ الرحلة"}
          </button>
        ) : null}
        {phase === "running" ? (
          <div className={gameStyles.laneControls} aria-label="التحكم بالمسار">
            <button type="button" className={gameStyles.laneButton} onClick={() => moveLane(0)} aria-label="المسار الأول">
              ١
            </button>
            <button type="button" className={gameStyles.laneButton} onClick={() => moveLane(1)} aria-label="المسار الثاني">
              ٢
            </button>
            <button type="button" className={gameStyles.laneButton} onClick={() => moveLane(2)} aria-label="المسار الثالث">
              ٣
            </button>
          </div>
        ) : null}

        {phase === "station" ? (
          <div className={gameStyles.stationPanel} role="group" aria-label="محطة قيمة">
            {question ? (
              <>
                <p className={gameStyles.stationPrompt}>{question.promptAr}</p>
                <div className={gameStyles.stationOptions}>
                  {question.options.map((option, index) => {
                    const isCorrect = index === question.correctIndex;
                    const chosen = picked === index;
                    return (
                      <button
                        key={option}
                        type="button"
                        className={`${gameStyles.stationOption} ${picked !== null && isCorrect ? gameStyles.stationCorrect : ""} ${
                          chosen && !isCorrect ? gameStyles.stationWrong : ""
                        }`}
                        onClick={() => answer(index)}
                        disabled={picked !== null}
                      >
                        {option}
                      </button>
                    );
                  })}
                </div>
                {picked !== null ? (
                  <>
                    <p className={gameStyles.stationReference}>{question.referenceAr}</p>
                    <button type="button" className={gameStyles.startButton} onClick={continueRun} data-visual="kids-caravan-continue">
                      واصل الرحلة
                    </button>
                  </>
                ) : null}
              </>
            ) : (
              <>
                <p className={gameStyles.stationPrompt}>
                  {quizError ? "محطة استراحة — واصل الطريق بأمان." : "محطة استراحة — واصل الطريق بأمان."}
                </p>
                <button type="button" className={gameStyles.startButton} onClick={continueRun}>
                  واصل الرحلة
                </button>
              </>
            )}
          </div>
        ) : null}

        {phase === "won" ? (
          <p className={gameStyles.winBanner} role="status" data-visual="kids-caravan-win">
            <Check size={16} aria-hidden />             أكملت الرحلة! جمعت {collected.water + collected.dates + collected.stars} من العلامات،
            ومررت بثلاث محطات.
          </p>
        ) : null}
      </div>
    </div>
  );
}
