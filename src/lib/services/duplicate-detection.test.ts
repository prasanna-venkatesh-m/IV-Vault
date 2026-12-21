import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  evaluateDuplicateCandidates,
  normalizeQuestionText,
  type DuplicateCandidateRow,
} from "./duplicate-detection";

function makeCandidate(
  overrides: Partial<DuplicateCandidateRow>,
): DuplicateCandidateRow {
  return {
    id: "11111111-1111-1111-1111-111111111111",
    title: "What is Dependency Injection?",
    short_answer: "A design pattern for inversion of control.",
    category_id: null,
    priority: "medium",
    difficulty: "intermediate",
    learning_status: "not_started",
    archived_at: null,
    is_exact: false,
    trgm_similarity: 0,
    fts_rank: 0,
    ...overrides,
  };
}

describe("normalizeQuestionText", () => {
  it("normalizes punctuation and whitespace while preserving tech symbols", () => {
    assert.equal(
      normalizeQuestionText("  What is C# & ASP.NET Core? "),
      "what is c# asp.net core",
    );
    assert.equal(
      normalizeQuestionText("C++ vs C#"),
      "c++ vs c#",
    );
  });
});

describe("evaluateDuplicateCandidates", () => {
  it("blocks exact duplicates", () => {
    const res = evaluateDuplicateCandidates("what is dependency injection", [
      makeCandidate({ is_exact: true, trgm_similarity: 1 }),
    ]);
    assert.equal(res.classification, "exact_duplicate");
    assert.equal(res.allowedToCreate, false);
  });

  it("requires confirmation for highly similar questions and allows after confirmation", () => {
    const candidates = [
      makeCandidate({
        title: "Explain Dependency Injection in .NET",
        trgm_similarity: 0.78,
        fts_rank: 0.2,
      }),
    ];
    const blocked = evaluateDuplicateCandidates(
      "Explain Dependency Injection in ASP.NET",
      candidates,
      false,
    );
    assert.equal(blocked.classification, "highly_similar");
    assert.equal(blocked.allowedToCreate, false);
    assert.equal(blocked.requiresConfirmation, true);

    const confirmed = evaluateDuplicateCandidates(
      "Explain Dependency Injection in ASP.NET",
      candidates,
      true,
    );
    assert.equal(confirmed.classification, "highly_similar");
    assert.equal(confirmed.allowedToCreate, true);
    assert.equal(confirmed.requiresConfirmation, false);
  });

  it("allows different questions about the same concept as related", () => {
    const res = evaluateDuplicateCandidates(
      "What are the different Dependency Injection lifetimes?",
      [
        makeCandidate({
          title: "What is Dependency Injection?",
          trgm_similarity: 0.43,
          fts_rank: 0.12,
        }),
      ],
    );
    assert.equal(res.classification, "related_question");
    assert.equal(res.allowedToCreate, true);
  });
});
