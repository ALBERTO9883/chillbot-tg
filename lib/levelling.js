const BASE = 100; // exp necesaria para llegar al nivel 1
const GROWTH = 1.6; // qué tan rápido crece la dificultad

export function expForLevel(level, multiplier = global.multiplier || 1) {
  if (level <= 0) return 0;
  return Math.round(BASE * Math.pow(level, GROWTH) * multiplier);
}

export function xpRange(level, multiplier) {
  const min = expForLevel(level, multiplier);
  const max = expForLevel(level + 1, multiplier);
  return { min, max, xp: max - min };
}

export function findLevel(exp, multiplier) {
  let level = 0;
  while (exp >= expForLevel(level + 1, multiplier)) level++;
  return level;
}

export function canLevelUp(level, exp, multiplier) {
  return exp >= expForLevel(level + 1, multiplier);
}

export function progressBar(level, exp, size = 10) {
  const { min, xp } = xpRange(level);
  const current = Math.max(0, Math.min(exp - min, xp));
  const filled = Math.round((current / xp) * size);
  return "▰".repeat(filled) + "▱".repeat(size - filled);
}

const ROLES = [
  [0, "🌱 Novato"],
  [5, "🍃 Aprendiz"],
  [10, "🌊 Explorador"],
  [20, "⚔️ Guerrero"],
  [30, "🛡️ Veterano"],
  [40, "💎 Élite"],
  [55, "🔥 Maestro"],
  [70, "👑 Gran Maestro"],
  [85, "🌌 Leyenda"],
  [100, "🧊 ChillGod"],
];

export function getRole(level = 0) {
  let role = ROLES[0][1];
  for (const [min, name] of ROLES) if (level >= min) role = name;
  return role;
}
