export type CorruptionLevel = 1 | 2 | 3 | 4 | 5;

export type CountryData = {
  name: {
    common: string;
  }
  capital?: string[];
  population: number;
  region: string;
  flag: string;
}

export type SanitizedCountry = {
  name: string
  capital: string
  population: number | string
  region: string
  flag: string
  noise?: string[]
}

const LABEL_FIELD_PRIORITY = ["name", "flag", "capital", "region", "population"] as const;
type LabelField = typeof LABEL_FIELD_PRIORITY[number];

export const getHiddenLabelFields = (corrupted: SanitizedCountry): LabelField[] => {
  return LABEL_FIELD_PRIORITY.filter((field) => corrupted[field] === "????");
}

const formatFieldValue = (country: SanitizedCountry, field: LabelField): string => {
  const value = country[field];

  if (field === "population") {
    return typeof value === "number" ? value.toLocaleString() : String(value);
  }

  return String(value);
}

export const formatOptionLabelFromHiddenFields = (
  option: SanitizedCountry,
  hiddenFields: LabelField[],
) => {
  if (hiddenFields.length === 0) {
    return option.name;
  }

  const labelFields = hiddenFields.slice(0, Math.min(hiddenFields.length, 2));
  return labelFields.map((field) => formatFieldValue(option, field)).join(", ");
}

export const corruptCountryData = (allCountries: SanitizedCountry[], level: CorruptionLevel) => {
  const correct = pickOne(allCountries);
  let corrupted = { ...correct };

  corrupted = applyFieldRemoval(corrupted, level);
  corrupted = applyFieldSwap(corrupted, allCountries, level);
  corrupted = applyNoiseInjection(corrupted, level);
  corrupted = applyHintDistortion(corrupted, level);

  return {corrupted, correct};
}

export const normalizeCountry = (country: CountryData): SanitizedCountry => {
  return {
    name: country.name.common,
    capital: country.capital?.[0] ?? "Unknown",
    population: country.population,
    region: country.region,
    flag: country.flag,
  };
}

const applyFieldRemoval = (data: SanitizedCountry, level: CorruptionLevel) => {
  const fields: (keyof SanitizedCountry)[] = ["name", "capital", "region", "population", "flag"];

  const removalCount = Math.min(level, 3); // cap removal

  const shuffled = shuffle(fields);

  for (let i = 0; i < removalCount; i++) {
    const key = shuffled[i];
    (data[key] as string | number) = "????";
  }

  return data;
}

const applyFieldSwap = (data: SanitizedCountry, allCountries: SanitizedCountry[], level: CorruptionLevel) => {
  const swapChance = 0.2 * level;

  if (Math.random() > swapChance) return data;

  const similar = findSimilarCountry(data, allCountries);
  
  const fieldsToSwap = pickRandom<"capital" | "population" | "region">(["capital", "population", "region"], level - 1);

  fieldsToSwap.forEach(field => {
    if (field === "population") {
      data.population = similar.population;
    } else {
      data[field] = similar[field];
    }
  });

  return data;
}

const findSimilarCountry = (target: SanitizedCountry, allCountries: SanitizedCountry[]) => {
  return allCountries
    .map(c => ({
      country: c,
      score: similarityScore(target, c),
    }))
    .sort((a, b) => b.score - a.score)[1].country; // avoid self
}

const similarityScore = (a: SanitizedCountry, b: SanitizedCountry) => {
  let score = 0;

  if (a.region === b.region) score += 3;
  if (Math.abs(Number(a.population) - Number(b.population)) < 20_000_000) score += 2;
  if (a.capital[0] === b.capital?.[0]) score += 1;

  return score;
}

const applyNoiseInjection = (data: SanitizedCountry, level: CorruptionLevel) => {
  if (level < 2) return data;

  const noisePool = [
    "Timezone: GMT+1",
    "Currency: Unknown",
    "Calling Code: +XXX",
    "Drives on: Left",
  ];

  const noiseCount = Math.floor(level / 2);

  data.noise = shuffle(noisePool).slice(0, noiseCount);

  return data;
}

const applyHintDistortion = (data: SanitizedCountry, level: CorruptionLevel) => {
  if (data.population !== "????") {
    const variance = level * 0.1;

    const factor = 1 + (Math.random() * variance - variance / 2);

    data.population = Math.round(Number(data.population) * factor);
  }

  return data;
}

export const isSolvable = (corrupted: SanitizedCountry, correct: SanitizedCountry) => {
  let matches = 0;

  for (const field of ["capital", "region", "flag"] as const) {
    if (corrupted[field] === correct[field]) matches++;
  }

  return matches >= 1; // at least one strong signal
}

export const generateOptions = (correct: SanitizedCountry, allCountries: SanitizedCountry[]) => {
  const regional = allCountries.filter(c => c.region === correct.region && c.name !== correct.name);
  const globalPool = allCountries.filter(c => c.name !== correct.name);

  const distractors: SanitizedCountry[] = shuffle(regional).slice(0, 3);

  if (distractors.length < 3) {
    const existing = new Set(distractors.map(c => c.name));
    const fallback = shuffle(globalPool).filter(c => !existing.has(c.name)).slice(0, 3 - distractors.length);
    distractors.push(...fallback);
  }

  return shuffle([correct, ...distractors]);
}

const shuffle = <T>(array: T[]): T[] => {
  const arr = [...array]; // avoid mutating original

  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));

    [arr[i], arr[j]] = [arr[j], arr[i]];
  }

  return arr;
}

const pickRandom = <T>(array: T[], count: number): T[] => {
  if (count <= 0) return [];

  const shuffled = shuffle(array); // reuse your Fisher–Yates
  return shuffled.slice(0, Math.min(count, array.length));
}

const pickOne = <T>(array: T[]): T => {
  return array[Math.floor(Math.random() * array.length)];
}

// const PRIORITY: (keyof SanitizedCountry)[] = [
//   "flag",
//   "name",
//   "capital",
//   "region",
//   "population",
// ];

// export function formatHiddenFields(
//   item: SanitizedCountry,
//   correct: SanitizedCountry
// ): string {
//   const missing = PRIORITY.filter((k) => item[k] === "????").slice(0, 2);

//   return missing
//     .map((key) => {
//       const value = correct[key];

//       if (key === "population") {
//         return `(${value} population)`;
//       }

//       return String(value);
//     })
//     .join(" ");
// }