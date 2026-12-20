import type {
  GroundingStats,
  ReadinessStats,
  Requirement,
} from "@/lib/schema";

type RawRequirement = Omit<Requirement, "sourceVerified">;

function normalizeForMatch(value: string): string {
  return value
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2013|\u2014/g, "-")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

export function isSourcePhraseGrounded(
  inputText: string,
  sourcePhrase: string | null
): boolean {
  if (!sourcePhrase) return false;
  const normalizedInput = normalizeForMatch(inputText);
  const normalizedPhrase = normalizeForMatch(sourcePhrase);
  if (!normalizedPhrase) return false;
  return normalizedInput.includes(normalizedPhrase);
}

export function groundAnalysisRequirements(
  inputText: string,
  requirements: RawRequirement[]
): { requirements: Requirement[]; stats: GroundingStats } {
  let totalWithSource = 0;
  let verified = 0;
  let unverified = 0;

  const grounded = requirements.map((req) => {
    const cleanedPhrase = req.sourcePhrase?.trim() || null;
    if (!cleanedPhrase) {
      return {
        ...req,
        sourcePhrase: null,
        sourceVerified: false,
      };
    }

    totalWithSource += 1;
    const matched = isSourcePhraseGrounded(inputText, cleanedPhrase);
    if (matched) {
      verified += 1;
    } else {
      unverified += 1;
    }

    return {
      ...req,
      sourcePhrase: cleanedPhrase,
      sourceVerified: matched,
    };
  });

  return {
    requirements: grounded,
    stats: {
      totalWithSource,
      verified,
      unverified,
    },
  };
}

export function computeReadinessStats(
  requirements: Pick<Requirement, "status">[]
): ReadinessStats {
  const total = requirements.length;
  if (total === 0) {
    return {
      total: 0,
      confirmed: 0,
      unclear: 0,
      missing: 0,
      scorePercent: 0,
    };
  }

  let confirmed = 0;
  let unclear = 0;
  let missing = 0;

  for (const req of requirements) {
    if (req.status === "Confirmed") confirmed += 1;
    else if (req.status === "Unclear") unclear += 1;
    else missing += 1;
  }

  const weighted = confirmed + unclear * 0.4;
  const scorePercent = Math.round((weighted / total) * 100);

  return {
    total,
    confirmed,
    unclear,
    missing,
    scorePercent,
  };
}
