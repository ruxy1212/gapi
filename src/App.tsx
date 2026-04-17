import { useEffect, useRef, useState } from 'react'
import { corruptCountryData, generateOptions, normalizeCountry, type CorruptionLevel, type SanitizedCountry } from './utils/helper'

type GameState = {
  correct: SanitizedCountry;
  corrupted: SanitizedCountry;
  options: SanitizedCountry[];
  level: CorruptionLevel;
  status: "playing" | "correct" | "wrong";
};

function App() {
  const allCountriesRef = useRef<SanitizedCountry[]>([]);

  const startGame = async () => {
    const raw = await fetch("https://restcountries.com/v3.1/all?fields=name,capital,population,region,flag")
      .then(res => res.json());
    
    const countries: SanitizedCountry[] = raw.map(normalizeCountry);
    allCountriesRef.current = countries;
    const {corrupted, correct} = corruptCountryData(countries, 1);
    const options = generateOptions(correct, countries);

    setGameState({
      correct,
      corrupted,
      options,
      level: 1,
      status: "playing",
    });
  };

  const nextRoundWrapper = () => {
    setGameState((prev) => {
      if (!prev) return prev;

      const nextLevel = prev.status === "correct"
        ? Math.min(prev.level + 1, 5)
        : 1;

      const {corrupted, correct} = corruptCountryData(allCountriesRef.current, nextLevel as CorruptionLevel);
      const options = generateOptions(correct, allCountriesRef.current);

      setGameState({
        correct,
        corrupted,
        options,
        level: nextLevel as CorruptionLevel,
        status: "playing",
      });

      return prev;
    });
  };

  const handleAnswer = (selected: SanitizedCountry) => {
    setGameState((prev) => {
      if (!prev) return prev;

      const isCorrect = selected.name === prev.correct.name;

      return {
        ...prev,
        status: isCorrect ? "correct" : "wrong",
      };
    });
  };

  const [state, setGameState] = useState<GameState | null>(null);

  useEffect(() => {
    startGame();
  }, []);

  if (!state) return <div>Loading...</div>;

  return (
    <div>
      <h2>Corrupted Data</h2>

      <pre>{JSON.stringify(state.corrupted, null, 2)}</pre>

      <h3>Options</h3>

      {state.options.map((opt) => (
        <button
          key={opt.name}
          onClick={() => handleAnswer(opt)}
        >
          {opt.name}
        </button>
      ))}

      {state.status !== "playing" && (
        <div>
          {state.status === "correct" ? "✅ Correct" : "❌ Wrong"}
          <button onClick={() => nextRoundWrapper()}>Next</button>
        </div>
      )}
    </div>
  )
}

export default App
