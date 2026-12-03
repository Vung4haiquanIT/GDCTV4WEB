export interface SearchField {
  text?: string | null;
  weight?: number;
}

export function removeAccents(input?: string | null): string {
  if (!input) return '';
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D');
}

export function normalizeForSearch(input?: string | null): string {
  if (!input) return '';
  return removeAccents(input.toLowerCase())
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function levenshteinDistance(s1: string, s2: string): number {
  const m = s1.length;
  const n = s2.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = s1[i - 1] === s2[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[m][n];
}

function matchesTokenFuzzy(token: string, targetWords: string[]): boolean {
  if (!token) return true;
  for (const w of targetWords) {
    if (w === token || (token.length >= 3 && w.startsWith(token))) return true;
  }
  const maxDist = token.length >= 8 ? 2 : token.length >= 5 ? 1 : 0;
  if (maxDist > 0) {
    for (const w of targetWords) {
      if (Math.abs(w.length - token.length) <= maxDist && levenshteinDistance(token, w) <= maxDist) {
        return true;
      }
    }
  }
  return false;
}

function matchesAcronym(queryNorm: string, targetWords: string[]): boolean {
  if (queryNorm.length < 2 || targetWords.length === 0) return false;
  const acronym = targetWords.map((w) => w[0] || '').join('');
  return acronym.includes(queryNorm);
}

export function filterAndRank<T>(
  items: T[],
  query: string,
  extractFields: (item: T) => SearchField[],
  minKeywords?: number
): T[] {
  const cleanQuery = (query || '').trim();
  if (!cleanQuery) return items;

  const normQuery = normalizeForSearch(cleanQuery);
  const compactQuery = normQuery.replace(/\s+/g, '');
  const queryTokens = Array.from(new Set(normQuery.split(' ').filter(Boolean)));
  if (queryTokens.length === 0) return items;

  const rawTokens = Array.from(new Set(cleanQuery.toLowerCase().split(/[^\p{L}0-9]+/u).filter(Boolean)));
  const threshold = minKeywords ?? (queryTokens.length >= 2 ? 2 : 1);

  const scored: { item: T; matchedCount: number; score: number }[] = [];

  for (const item of items) {
    const fields = extractFields(item)
      .filter((f) => f.text && f.text.trim().length > 0)
      .map((f) => {
        const text = f.text!;
        const norm = normalizeForSearch(text);
        return {
          rawText: text.toLowerCase(),
          normText: norm,
          targetWords: norm.split(' ').filter(Boolean),
          compactText: norm.replace(/\s+/g, ''),
          weight: f.weight ?? 1.0,
        };
      });

    if (fields.length === 0) continue;

    const matchedTokens = new Set<string>();
    let totalScore = 0;

    for (const field of fields) {
      if (field.normText.includes(normQuery)) {
        totalScore += 120 * field.weight;
        if (field.rawText.includes(cleanQuery.toLowerCase())) totalScore += 60 * field.weight;
        queryTokens.forEach((t) => matchedTokens.add(t));
      } else if (compactQuery.length >= 4 && field.compactText.includes(compactQuery)) {
        totalScore += 70 * field.weight;
        queryTokens.forEach((t) => matchedTokens.add(t));
      }
      if (compactQuery.length >= 2 && matchesAcronym(compactQuery, field.targetWords)) {
        totalScore += 90 * field.weight;
        queryTokens.forEach((t) => matchedTokens.add(t));
      }
    }

    for (const token of queryTokens) {
      let tokenMatched = false;
      let tokenScore = 0;

      for (const field of fields) {
        let fScore = 0;
        const exactCount = field.targetWords.filter((w) => w === token).length;
        if (exactCount > 0) {
          fScore = Math.max(fScore, (20 + (exactCount - 1) * 3) * field.weight);
          tokenMatched = true;
        }
        const prefixCount = token.length >= 3 ? field.targetWords.filter((w) => w.startsWith(token) && w !== token).length : 0;
        if (prefixCount > 0) {
          fScore = Math.max(fScore, (12 + (prefixCount - 1) * 2) * field.weight);
          tokenMatched = true;
        }
        if (token.length >= 4 && field.compactText.includes(token) && fScore === 0) {
          fScore = Math.max(fScore, 8 * field.weight);
          tokenMatched = true;
        }
        if (token.length >= 5 && fScore === 0 && matchesTokenFuzzy(token, field.targetWords)) {
          fScore = Math.max(fScore, 5 * field.weight);
          tokenMatched = true;
        }
        if (fScore > 0 && rawTokens.some((rt) => field.rawText.includes(rt))) {
          fScore += 3 * field.weight;
        }
        tokenScore += fScore;
      }

      if (tokenMatched) {
        matchedTokens.add(token);
        totalScore += tokenScore;
      }
    }

    if (matchedTokens.size === queryTokens.length) {
      totalScore += 150;
    } else if (queryTokens.length >= 3 && matchedTokens.size >= queryTokens.length * 0.67) {
      totalScore += 50;
    }

    if (matchedTokens.size >= threshold && totalScore > 0) {
      scored.push({ item, matchedCount: matchedTokens.size, score: totalScore });
    }
  }

  scored.sort((a, b) => b.matchedCount - a.matchedCount || b.score - a.score);
  return scored.map((s) => s.item);
}
