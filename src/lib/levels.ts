export interface StudentLevel {
  name: string;
  minCoins: number;
  nextCoins: number | null;
  nextName: string | null;
  badgeClass: string;
  barClass: string;
}

const LEVELS: Omit<StudentLevel, "nextCoins" | "nextName">[] = [
  {
    name: "Boshlang'ich",
    minCoins: 0,
    badgeClass: "bg-sky-400/20 text-sky-100 border-sky-300/30",
    barClass: "from-sky-300 to-cyan-200",
  },
  {
    name: "Izlanuvchi",
    minCoins: 50,
    badgeClass: "bg-emerald-400/20 text-emerald-100 border-emerald-300/30",
    barClass: "from-emerald-300 to-teal-200",
  },
  {
    name: "Bilimdon",
    minCoins: 100,
    badgeClass: "bg-amber-400/25 text-amber-100 border-amber-300/40",
    barClass: "from-amber-300 to-yellow-200",
  },
  {
    name: "Chempion",
    minCoins: 150,
    badgeClass: "bg-fuchsia-400/25 text-fuchsia-100 border-fuchsia-300/40",
    barClass: "from-fuchsia-300 to-pink-200",
  },
  {
    name: "Afsona",
    minCoins: 200,
    badgeClass: "bg-amber-300/30 text-amber-100 border-amber-200/50",
    barClass: "from-amber-200 via-yellow-300 to-orange-300",
  },
];

export function getStudentLevel(coins: number): StudentLevel {
  let idx = 0;
  for (let i = LEVELS.length - 1; i >= 0; i--) {
    if (coins >= LEVELS[i].minCoins) {
      idx = i;
      break;
    }
  }
  const current = LEVELS[idx];
  const next = LEVELS[idx + 1] ?? null;

  return {
    ...current,
    nextCoins: next ? next.minCoins : null,
    nextName: next ? next.name : null,
  };
}

export function getLevelProgress(coins: number, level: StudentLevel): number {
  if (level.nextCoins === null) return 100;
  const span = level.nextCoins - level.minCoins;
  if (span <= 0) return 100;
  const gained = Math.max(0, coins - level.minCoins);
  return Math.min(100, Math.round((gained / span) * 100));
}

const MOTIVATIONAL_QUOTES = [
  "Har bir dars — kelajakdagi katta muvaffaqiyat sari bir qadam.",
  "Bugun qilingan kichik harakat ertangi katta g'alabani yaratadi.",
  "Bilim — hech kim tortib ololmaydigan eng qimmat boylik.",
  "To'xtamang! Har bir to'plangan coin — mehnatingiz natijasi.",
  "Chempionlar har kuni oz-ozdan, lekin tinimsiz o'rganadilar.",
  "O'zingizga ishoning — siz o'ylaganingizdan ko'ra kuchliroqsiz!",
  "Savol berishdan qo'rqmang: eng aqlli o'quvchilar ko'p so'raydilar.",
];

export function getDailyMotivation(): string {
  const day = new Date().getDate();
  return MOTIVATIONAL_QUOTES[day % MOTIVATIONAL_QUOTES.length];
}
