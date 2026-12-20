export function usernameToEmail(username: string): string {
  const clean = username.trim().toLowerCase().replace(/\s+/g, "");
  return `${clean}@aspiro.local`;
}

export function formatUZS(amount: number): string {
  return `${new Intl.NumberFormat("uz-UZ").format(amount)} so'm`;
}

export function formatDateUz(dateStr: string): string {
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  const day = String(d.getDate()).padStart(2, "0");
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const year = d.getFullYear();
  return `${day}.${month}.${year}`;
}

export function formatDateTimeUz(dateStr: string): string {
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  const day = String(d.getDate()).padStart(2, "0");
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const year = d.getFullYear();
  const hours = String(d.getHours()).padStart(2, "0");
  const minutes = String(d.getMinutes()).padStart(2, "0");
  return `${day}.${month}.${year} ${hours}:${minutes}`;
}

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function getCurrentMonthYear(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

const UZ_MONTHS = [
  "Yanvar",
  "Fevral",
  "Mart",
  "Aprel",
  "May",
  "Iyun",
  "Iyul",
  "Avgust",
  "Sentabr",
  "Oktabr",
  "Noyabr",
  "Dekabr",
];

export function formatMonthYearUz(monthYear: string): string {
  const [y, m] = monthYear.split("-");
  const idx = Number(m) - 1;
  if (idx < 0 || idx > 11) return monthYear;
  return `${UZ_MONTHS[idx]} ${y}`;
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

export function isBirthdayToday(birthDate: string | null): boolean {
  if (!birthDate) return false;
  const parts = birthDate.split("-");
  if (parts.length !== 3) return false;
  const now = new Date();
  const m = Number(parts[1]);
  const d = Number(parts[2]);
  return now.getMonth() + 1 === m && now.getDate() === d;
}
