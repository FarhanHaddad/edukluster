
// Helper normKey: Trim + Lowercase untuk pencegahan kolisi kolasi MySQL (utf8mb4_unicode_ci)
function normKey(s) {
  if (s === null || s === undefined) return '';
  return String(s).trim().toLowerCase();
}

// Kelompokkan daftar nilai mentah/standar berdasarkan normKey
// Mengembalikan array of { key (normKey), label (varian trimmed terbanyak), count (total grup) }
function groupValueDistribution(values) {
  const groups = new Map();

  for (let i = 0; i < values.length; i++) {
    const raw = values[i];
    if (raw === null || raw === undefined) continue;
    const str = String(raw);
    const nk = normKey(str);
    if (nk === '') continue;
    const trimmed = str.trim();

    if (!groups.has(nk)) {
      groups.set(nk, {
        nk,
        totalCount: 0,
        trimmedCounts: new Map(),
      });
    }

    const g = groups.get(nk);
    g.totalCount += 1;
    g.trimmedCounts.set(trimmed, (g.trimmedCounts.get(trimmed) || 0) + 1);
  }

  const result = [];
  for (const [nk, g] of groups.entries()) {
    let bestLabel = '';
    let maxCount = -1;
    for (const [trimmed, count] of g.trimmedCounts.entries()) {
      if (count > maxCount) {
        maxCount = count;
        bestLabel = trimmed;
      }
    }
    result.push({
      key: nk,
      label: bestLabel,
      count: g.totalCount,
    });
  }

  return result;
}

// RULE WAJIB: BigInt -> Number di semua response.
function toNumber(value) {
  if (value === null || value === undefined) return null;
  return Number(value);
}

// Prisma Decimal -> string desimal PRESISI PENUH di JSON (mis. "80.0000").
// Kenapa string: oracle membandingkan integrated_data vs workbook dgn tolerance
// absolut ±0.005 — nilai tak-representable binary (mis. 76.6667) TIDAK boleh
// terkorupsi lewat konversi Number/JSON double. FE tinggal Number(v).
function decimalToRaw(value) {
  if (value === null || value === undefined) return null;
  return value.toString();
}

module.exports = { normKey, groupValueDistribution, toNumber, decimalToRaw };
