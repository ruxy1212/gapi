import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import {
  corruptCountryData,
  formatOptionLabelFromHiddenFields,
  generateOptions,
  getHiddenLabelFields,
  normalizeCountry,
  type CorruptionLevel,
  type SanitizedCountry,
} from './utils/helper'

type GameState = {
  correct: SanitizedCountry;
  corrupted: SanitizedCountry;
  options: SanitizedCountry[];
  level: CorruptionLevel;
  status: "playing" | "correct" | "wrong";
  selectedName: string | null;
  correction: string | null;
  streak: number;
  bestStreak: number;
  wrongShakeName: string | null;
};

const BEST_STREAK_STORAGE_KEY = 'gapi-best-streak';

function App() {
  const allCountriesRef = useRef<SanitizedCountry[]>([]);
  const bestStreakRef = useRef(0);

  const getSavedBestStreak = () => {
    const saved = window.localStorage.getItem(BEST_STREAK_STORAGE_KEY);
    const parsed = Number(saved);

    if (Number.isFinite(parsed) && parsed >= 0) return parsed;
    return 0;
  };

  const persistBestStreak = (value: number) => {
    if (value > bestStreakRef.current) {
      bestStreakRef.current = value;
      window.localStorage.setItem(BEST_STREAK_STORAGE_KEY, String(value));
    }
  };

  const buildRound = (level: CorruptionLevel, streak: number): GameState => {
    const { corrupted, correct } = corruptCountryData(allCountriesRef.current, level);
    const options = generateOptions(correct, allCountriesRef.current);

    return {
      correct,
      corrupted,
      options,
      level,
      status: 'playing',
      selectedName: null,
      correction: null,
      streak,
      bestStreak: bestStreakRef.current,
      wrongShakeName: null,
    };
  };

  const goToNextStage = () => {
    setGameState((prev) => {
      if (!prev) return prev;
      if (prev.status === 'playing') return prev;

      const nextLevel = prev.status === 'correct'
        ? Math.min(prev.level + 1, 5)
        : 1;

      return buildRound(nextLevel as CorruptionLevel, prev.streak);
    });
  };

  const handleAnswer = (selected: SanitizedCountry) => {
    setGameState((prev) => {
      if (!prev) return prev;
      if (prev.status !== 'playing') return prev;

      const isCorrect = selected.name === prev.correct.name;
      const nextStreak = isCorrect ? prev.streak + 1 : 0;

      if (nextStreak > bestStreakRef.current) {
        persistBestStreak(nextStreak);
      }

      return {
        ...prev,
        status: isCorrect ? 'correct' : 'wrong',
        selectedName: selected.name,
        correction: isCorrect ? null : `Correct answer: ${prev.correct.name}`,
        streak: nextStreak,
        bestStreak: Math.max(prev.bestStreak, nextStreak),
        wrongShakeName: isCorrect ? null : selected.name,
      };
    });
  };

  const [state, setGameState] = useState<GameState | null>(null);

  useEffect(() => {
    const run = async () => {
      const raw = await fetch('https://restcountries.com/v3.1/all?fields=name,capital,population,region,flag')
        .then(res => res.json());

      const countries: SanitizedCountry[] = raw.map(normalizeCountry);
      allCountriesRef.current = countries;

      const savedBest = getSavedBestStreak();
      bestStreakRef.current = savedBest;

      setGameState(buildRound(1, 0));
    };

    run();
  }, []);

  if (!state) return <div className="min-h-screen bg-slate-950 px-4 py-8 text-slate-100 flex justify-center items-center">Loading...</div>;
  const canAnswer = state.status === 'playing';
  const hiddenLabelFields = getHiddenLabelFields(state.corrupted);

  return (
    <div className="min-h-screen bg-slate-950 px-4 py-8 text-slate-100">
      <div className="mx-auto w-full max-w-3xl space-y-6">
        <header className="rounded-xl border border-cyan-400/40 bg-slate-900/80 p-4 shadow-[0_0_30px_rgba(34,211,238,0.15)]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h1 className="text-xl font-bold tracking-wide text-cyan-300">Corrupted Data Protocol</h1>
            <div className="flex flex-wrap gap-2 text-sm">
              <span className="hud-pill">Stage {state.level}/5</span>
              <span className="hud-pill">Streak {state.streak}</span>
              <span className="hud-pill">Highest {state.bestStreak}</span>
            </div>
          </div>
        </header>

        <section className="arcade-panel rounded-2xl border border-fuchsia-400/40 bg-slate-900/90 p-4 sm:p-6">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold uppercase tracking-[0.2em] text-fuchsia-300">Corrupted Data Feed</h2>
            <span className="text-xs text-fuchsia-200/80">Integrity loss: level {state.level}</span>
          </div>

          <pre className="rounded-xl border border-fuchsia-300/20 bg-slate-950/80 p-4 text-sm leading-relaxed text-fuchsia-100">
            {JSON.stringify(state.corrupted, null, 2)}
          </pre>
        </section>

        <section className="space-y-3">
          <h3 className="text-sm font-semibold uppercase tracking-[0.2em] text-cyan-200">Identify the Country</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            {state.options.map((opt) => {
              const isSelected = state.selectedName === opt.name;
              const isCorrectChoice = state.correct.name === opt.name;
              const isWrongSelected = state.status === 'wrong' && state.wrongShakeName === opt.name;

              return (
                <motion.button
                  key={opt.name}
                  whileTap={canAnswer ? { scale: 0.98 } : undefined}
                  animate={isWrongSelected ? { x: [0, -6, 6, -5, 5, 0] } : { x: 0 }}
                  transition={{ duration: 0.35 }}
                  onClick={() => handleAnswer(opt)}
                  disabled={!canAnswer}
                  className={[
                    'game-btn rounded-xl px-4 py-3 text-left font-semibold tracking-wide transition disabled:cursor-not-allowed disabled:opacity-80',
                    isSelected && state.status === 'correct' ? 'border-green-600/80 text-emerald-100' : '',
                    isSelected && state.status === 'wrong' ? 'border-rose-600/80 text-rose-100' : '',
                    !isSelected && state.status === 'wrong' && isCorrectChoice ? 'border-green-500/70 text-emerald-100' : '',
                  ].join(' ')}
                >
                  {formatOptionLabelFromHiddenFields(opt, hiddenLabelFields)}
                </motion.button>
              );
            })}
          </div>
        </section>

        <AnimatePresence mode="wait">
          {state.status !== 'playing' && (
            <div className="fixed inset-0 z-50 flex items-center justify-center">
              <div className="absolute inset-0 bg-black/40 backdrop-blur-sm"></div>

              <motion.div
                key={state.status}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                className="relative w-[80%] max-w-150 rounded-xl border border-slate-700 bg-slate-900/90 p-4 text-center"
              >
                <p className="font-semibold text-center">
                  {state.status === 'correct' ? '✅ Correct! Stage unlocked.' : '❌ Wrong choice.'}
                </p>
                {state.correction && (
                  <p className="mt-1 text-sm text-rose-200 text-center">{state.correction}</p>
                )}
                <button className="game-btn mt-3 rounded-xl px-4 py-2 font-semibold" onClick={goToNextStage}>
                  Next Stage
                </button>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {state.status === 'playing' && (
          <div className="text-xs uppercase tracking-[0.14em] text-slate-400">
            Choose carefully. Wrong answers reset stage to 1.
          </div>
        )}
      </div>
    </div>
  )
}

export default App
