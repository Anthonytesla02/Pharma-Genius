import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import {
  drugsTable,
  activeIngredientsTable,
  drugIngredientsTable,
  quizScoresTable,
} from "@workspace/db";
import { eq, inArray } from "drizzle-orm";

const router: IRouter = Router();

// Get all active ingredients
router.get("/active-ingredients", async (_req, res) => {
  const ingredients = await db
    .select()
    .from(activeIngredientsTable)
    .orderBy(activeIngredientsTable.name);
  res.json(ingredients);
});

// Create active ingredient
router.post("/active-ingredients", async (req, res) => {
  const { name } = req.body;
  if (!name) {
    res.status(400).json({ error: "Name is required" });
    return;
  }
  const [ingredient] = await db
    .insert(activeIngredientsTable)
    .values({ name: name.trim() })
    .onConflictDoNothing()
    .returning();
  if (!ingredient) {
    const existing = await db
      .select()
      .from(activeIngredientsTable)
      .where(eq(activeIngredientsTable.name, name.trim()))
      .limit(1);
    res.status(201).json(existing[0]);
    return;
  }
  res.status(201).json(ingredient);
});

// Delete active ingredient
router.delete("/active-ingredients/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  await db.delete(activeIngredientsTable).where(eq(activeIngredientsTable.id, id));
  res.status(204).send();
});

// Get all drugs with ingredients
router.get("/drugs", async (_req, res) => {
  const drugs = await db.select().from(drugsTable).orderBy(drugsTable.brandName);
  const result = await Promise.all(
    drugs.map(async (drug) => {
      const links = await db
        .select({ ingredient: activeIngredientsTable })
        .from(drugIngredientsTable)
        .innerJoin(
          activeIngredientsTable,
          eq(drugIngredientsTable.ingredientId, activeIngredientsTable.id)
        )
        .where(eq(drugIngredientsTable.drugId, drug.id));
      return {
        ...drug,
        activeIngredients: links.map((l) => l.ingredient),
      };
    })
  );
  res.json(result);
});

// Get drug by ID
router.get("/drugs/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  const [drug] = await db.select().from(drugsTable).where(eq(drugsTable.id, id));
  if (!drug) {
    res.status(404).json({ error: "Drug not found" });
    return;
  }
  const links = await db
    .select({ ingredient: activeIngredientsTable })
    .from(drugIngredientsTable)
    .innerJoin(
      activeIngredientsTable,
      eq(drugIngredientsTable.ingredientId, activeIngredientsTable.id)
    )
    .where(eq(drugIngredientsTable.drugId, drug.id));
  res.json({ ...drug, activeIngredients: links.map((l) => l.ingredient) });
});

// Create drug
router.post("/drugs", async (req, res) => {
  const { brandName, drugGroup, indications, contraindications, sideEffects, mechanism, notes, activeIngredientIds } = req.body;
  if (!brandName) {
    res.status(400).json({ error: "Brand name is required" });
    return;
  }
  const [drug] = await db
    .insert(drugsTable)
    .values({ brandName, drugGroup, indications, contraindications, sideEffects, mechanism, notes })
    .returning();

  if (activeIngredientIds && activeIngredientIds.length > 0) {
    await db.insert(drugIngredientsTable).values(
      activeIngredientIds.map((iid: number) => ({ drugId: drug.id, ingredientId: iid }))
    );
  }

  const links = await db
    .select({ ingredient: activeIngredientsTable })
    .from(drugIngredientsTable)
    .innerJoin(
      activeIngredientsTable,
      eq(drugIngredientsTable.ingredientId, activeIngredientsTable.id)
    )
    .where(eq(drugIngredientsTable.drugId, drug.id));

  res.status(201).json({ ...drug, activeIngredients: links.map((l) => l.ingredient) });
});

// Update drug
router.put("/drugs/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  const { brandName, drugGroup, indications, contraindications, sideEffects, mechanism, notes, activeIngredientIds } = req.body;

  const updateData: Record<string, unknown> = {};
  if (brandName !== undefined) updateData.brandName = brandName;
  if (drugGroup !== undefined) updateData.drugGroup = drugGroup;
  if (indications !== undefined) updateData.indications = indications;
  if (contraindications !== undefined) updateData.contraindications = contraindications;
  if (sideEffects !== undefined) updateData.sideEffects = sideEffects;
  if (mechanism !== undefined) updateData.mechanism = mechanism;
  if (notes !== undefined) updateData.notes = notes;

  const [drug] = await db
    .update(drugsTable)
    .set(updateData)
    .where(eq(drugsTable.id, id))
    .returning();

  if (!drug) {
    res.status(404).json({ error: "Drug not found" });
    return;
  }

  if (activeIngredientIds !== undefined) {
    await db.delete(drugIngredientsTable).where(eq(drugIngredientsTable.drugId, id));
    if (activeIngredientIds.length > 0) {
      await db.insert(drugIngredientsTable).values(
        activeIngredientIds.map((iid: number) => ({ drugId: id, ingredientId: iid }))
      );
    }
  }

  const links = await db
    .select({ ingredient: activeIngredientsTable })
    .from(drugIngredientsTable)
    .innerJoin(
      activeIngredientsTable,
      eq(drugIngredientsTable.ingredientId, activeIngredientsTable.id)
    )
    .where(eq(drugIngredientsTable.drugId, id));

  res.json({ ...drug, activeIngredients: links.map((l) => l.ingredient) });
});

// Delete drug
router.delete("/drugs/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  await db.delete(drugsTable).where(eq(drugsTable.id, id));
  res.status(204).send();
});

// In-memory quiz sessions
interface QuizQuestion {
  questionId: string;
  prompt: string;
  mode: string;
  drugId: number;
  ingredientId?: number;
  correctAnswers: string[];
  requiredCount: number;
}

interface QuizSessionData {
  sessionId: string;
  mode: string;
  questions: QuizQuestion[];
  currentIdx: number;
  score: number;
  answeredQuestions: Set<string>;
}

const activeSessions = new Map<string, QuizSessionData>();

function genId(): string {
  return Date.now().toString() + Math.random().toString(36).substr(2, 9);
}

router.post("/quiz/session", async (req, res) => {
  const { mode } = req.body;
  if (!mode || !["brand_to_ingredient", "ingredient_to_brand"].includes(mode)) {
    res.status(400).json({ error: "Invalid mode" });
    return;
  }

  const drugs = await db.select().from(drugsTable);
  if (drugs.length === 0) {
    res.status(400).json({ error: "No drugs available for quiz" });
    return;
  }

  const allLinks = await db
    .select({ drugId: drugIngredientsTable.drugId, ingredient: activeIngredientsTable })
    .from(drugIngredientsTable)
    .innerJoin(activeIngredientsTable, eq(drugIngredientsTable.ingredientId, activeIngredientsTable.id));

  const drugIngredientMap = new Map<number, { id: number; name: string }[]>();
  for (const link of allLinks) {
    if (!drugIngredientMap.has(link.drugId)) drugIngredientMap.set(link.drugId, []);
    drugIngredientMap.get(link.drugId)!.push(link.ingredient);
  }

  const questions: QuizQuestion[] = [];

  if (mode === "brand_to_ingredient") {
    for (const drug of drugs) {
      const ingredients = drugIngredientMap.get(drug.id) || [];
      if (ingredients.length === 0) continue;
      questions.push({
        questionId: genId(),
        prompt: `What are the active ingredient(s) in ${drug.brandName}?`,
        mode,
        drugId: drug.id,
        correctAnswers: ingredients.map((i) => i.name.toLowerCase()),
        requiredCount: 1,
      });
    }
  } else {
    // ingredient_to_brand: group drugs by ingredient
    const ingredientDrugMap = new Map<number, { drugId: number; brandName: string }[]>();
    for (const [drugId, ingredients] of drugIngredientMap.entries()) {
      const drug = drugs.find((d) => d.id === drugId);
      if (!drug) continue;
      for (const ing of ingredients) {
        if (!ingredientDrugMap.has(ing.id)) ingredientDrugMap.set(ing.id, []);
        ingredientDrugMap.get(ing.id)!.push({ drugId, brandName: drug.brandName });
      }
    }

    for (const [ingredientId, drugList] of ingredientDrugMap.entries()) {
      const ingredient = allLinks.find((l) => l.ingredient.id === ingredientId)?.ingredient;
      if (!ingredient) continue;
      const total = drugList.length;
      const required = Math.max(1, Math.floor(total / 2));
      const shuffled = [...drugList].sort(() => Math.random() - 0.5).slice(0, required);
      questions.push({
        questionId: genId(),
        prompt: `Name ${required} brand(s) containing ${ingredient.name}:`,
        mode,
        drugId: drugList[0].drugId,
        ingredientId: ingredientId,
        correctAnswers: drugList.map((d) => d.brandName.toLowerCase()),
        requiredCount: required,
      });
    }
  }

  // Shuffle questions
  const shuffled = questions.sort(() => Math.random() - 0.5);
  const sessionId = genId();

  activeSessions.set(sessionId, {
    sessionId,
    mode,
    questions: shuffled,
    currentIdx: 0,
    score: 0,
    answeredQuestions: new Set(),
  });

  const session = activeSessions.get(sessionId)!;
  const q = session.questions[0];

  res.status(201).json({
    sessionId,
    mode,
    totalQuestions: shuffled.length,
    currentQuestion: 1,
    score: 0,
    completed: false,
    question: q ? {
      questionId: q.questionId,
      prompt: q.prompt,
      mode: q.mode,
      drugId: q.drugId,
      ingredientId: q.ingredientId,
    } : undefined,
  });
});

router.get("/quiz/session/:id", async (req, res) => {
  const session = activeSessions.get(req.params.id);
  if (!session) {
    res.status(404).json({ error: "Session not found" });
    return;
  }
  const q = session.questions[session.currentIdx];
  res.json({
    sessionId: session.sessionId,
    mode: session.mode,
    totalQuestions: session.questions.length,
    currentQuestion: session.currentIdx + 1,
    score: session.score,
    completed: session.currentIdx >= session.questions.length,
    question: q ? {
      questionId: q.questionId,
      prompt: q.prompt,
      mode: q.mode,
      drugId: q.drugId,
      ingredientId: q.ingredientId,
    } : undefined,
  });
});

router.post("/quiz/session/:id/answer", async (req, res) => {
  const session = activeSessions.get(req.params.id);
  if (!session) {
    res.status(404).json({ error: "Session not found" });
    return;
  }

  const { questionId, answer } = req.body;
  const q = session.questions[session.currentIdx];
  if (!q || q.questionId !== questionId) {
    res.status(400).json({ error: "Invalid question" });
    return;
  }

  const userAnswer = answer.toLowerCase().trim();
  let correct = false;

  if (q.mode === "brand_to_ingredient") {
    correct = q.correctAnswers.some((ca) => ca === userAnswer || ca.includes(userAnswer) || userAnswer.includes(ca));
  } else {
    correct = q.correctAnswers.some((ca) => ca === userAnswer || ca.includes(userAnswer) || userAnswer.includes(ca));
  }

  const pointsEarned = correct ? 10 : 0;
  session.score += pointsEarned;
  session.currentIdx += 1;

  const completed = session.currentIdx >= session.questions.length;
  const nextQ = !completed ? session.questions[session.currentIdx] : undefined;

  if (completed) {
    const pct = Math.round((session.score / (session.questions.length * 10)) * 100);
    await db.insert(quizScoresTable).values({
      mode: session.mode,
      score: session.score,
      totalQuestions: session.questions.length,
      percentage: pct,
    });
    activeSessions.delete(req.params.id);
  }

  res.json({
    correct,
    pointsEarned,
    totalScore: session.score,
    correctAnswer: q.correctAnswers.join(", "),
    nextQuestion: nextQ ? {
      questionId: nextQ.questionId,
      prompt: nextQ.prompt,
      mode: nextQ.mode,
      drugId: nextQ.drugId,
      ingredientId: nextQ.ingredientId,
    } : undefined,
    completed,
    finalScore: completed ? session.score : undefined,
    totalQuestions: completed ? session.questions.length : undefined,
  });
});

router.get("/quiz/scores", async (_req, res) => {
  const scores = await db
    .select()
    .from(quizScoresTable)
    .orderBy(quizScoresTable.completedAt);
  res.json(scores.reverse());
});

export default router;
