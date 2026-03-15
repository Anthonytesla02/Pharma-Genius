import React, { createContext, useContext, useState, useCallback, useMemo, ReactNode } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";

const BASE = `https://${process.env.EXPO_PUBLIC_DOMAIN}/api`;

async function apiFetch<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    ...options,
    headers: { "Content-Type": "application/json", ...options?.headers },
  });
  if (!res.ok) throw new Error(`API Error: ${res.status}`);
  if (res.status === 204) return undefined as T;
  return res.json();
}

export interface ActiveIngredient {
  id: number;
  name: string;
  createdAt: string;
}

export interface Drug {
  id: number;
  brandName: string;
  drugGroup?: string | null;
  indications?: string | null;
  contraindications?: string | null;
  sideEffects?: string | null;
  mechanism?: string | null;
  notes?: string | null;
  activeIngredients: ActiveIngredient[];
  createdAt: string;
}

export interface QuizQuestion {
  questionId: string;
  prompt: string;
  mode: string;
  drugId: number;
  ingredientId?: number;
}

export interface QuizSession {
  sessionId: string;
  mode: string;
  totalQuestions: number;
  currentQuestion: number;
  score: number;
  completed: boolean;
  question?: QuizQuestion;
}

export interface AnswerResult {
  correct: boolean;
  pointsEarned: number;
  totalScore: number;
  correctAnswer: string;
  nextQuestion?: QuizQuestion;
  completed: boolean;
  finalScore?: number;
  totalQuestions?: number;
}

export interface QuizScore {
  id: number;
  mode: string;
  score: number;
  totalQuestions: number;
  percentage: number;
  completedAt: string;
}

export interface DrugInfo {
  brandName?: string;
  activeIngredients?: string[];
  drugGroup?: string;
  indications?: string;
  contraindications?: string;
  sideEffects?: string;
  mechanism?: string;
  notes?: string;
}

interface AppContextValue {
  drugs: Drug[];
  ingredients: ActiveIngredient[];
  isLoadingDrugs: boolean;
  isLoadingIngredients: boolean;
  createDrug: (data: {
    brandName: string;
    drugGroup?: string;
    indications?: string;
    contraindications?: string;
    sideEffects?: string;
    mechanism?: string;
    notes?: string;
    activeIngredientIds: number[];
  }) => Promise<Drug>;
  updateDrug: (id: number, data: Partial<{
    brandName: string;
    drugGroup: string;
    indications: string;
    contraindications: string;
    sideEffects: string;
    mechanism: string;
    notes: string;
    activeIngredientIds: number[];
  }>) => Promise<Drug>;
  deleteDrug: (id: number) => Promise<void>;
  createIngredient: (name: string) => Promise<ActiveIngredient>;
  deleteIngredient: (id: number) => Promise<void>;
  searchDrugInfo: (query: string, type: "brand" | "ingredient") => Promise<DrugInfo>;
  startQuizSession: (mode: "brand_to_ingredient" | "ingredient_to_brand") => Promise<QuizSession>;
  submitAnswer: (sessionId: string, questionId: string, answer: string) => Promise<AnswerResult>;
  scores: QuizScore[];
  isLoadingScores: boolean;
  refetchAll: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();

  const { data: drugs = [], isLoading: isLoadingDrugs, refetch: refetchDrugs } = useQuery({
    queryKey: ["drugs"],
    queryFn: () => apiFetch<Drug[]>("/drugs"),
  });

  const { data: ingredients = [], isLoading: isLoadingIngredients, refetch: refetchIngredients } = useQuery({
    queryKey: ["ingredients"],
    queryFn: () => apiFetch<ActiveIngredient[]>("/active-ingredients"),
  });

  const { data: scores = [], isLoading: isLoadingScores } = useQuery({
    queryKey: ["scores"],
    queryFn: () => apiFetch<QuizScore[]>("/quiz/scores"),
  });

  const createDrug = useCallback(async (data: Parameters<AppContextValue["createDrug"]>[0]): Promise<Drug> => {
    const drug = await apiFetch<Drug>("/drugs", { method: "POST", body: JSON.stringify(data) });
    await qc.invalidateQueries({ queryKey: ["drugs"] });
    return drug;
  }, [qc]);

  const updateDrug = useCallback(async (id: number, data: Parameters<AppContextValue["updateDrug"]>[1]): Promise<Drug> => {
    const drug = await apiFetch<Drug>(`/drugs/${id}`, { method: "PUT", body: JSON.stringify(data) });
    await qc.invalidateQueries({ queryKey: ["drugs"] });
    return drug;
  }, [qc]);

  const deleteDrug = useCallback(async (id: number): Promise<void> => {
    await apiFetch<void>(`/drugs/${id}`, { method: "DELETE" });
    await qc.invalidateQueries({ queryKey: ["drugs"] });
  }, [qc]);

  const createIngredient = useCallback(async (name: string): Promise<ActiveIngredient> => {
    const ing = await apiFetch<ActiveIngredient>("/active-ingredients", {
      method: "POST",
      body: JSON.stringify({ name }),
    });
    await qc.invalidateQueries({ queryKey: ["ingredients"] });
    return ing;
  }, [qc]);

  const deleteIngredient = useCallback(async (id: number): Promise<void> => {
    await apiFetch<void>(`/active-ingredients/${id}`, { method: "DELETE" });
    await qc.invalidateQueries({ queryKey: ["ingredients"] });
  }, [qc]);

  const searchDrugInfo = useCallback(async (query: string, type: "brand" | "ingredient"): Promise<DrugInfo> => {
    return apiFetch<DrugInfo>("/ai/drug-info", {
      method: "POST",
      body: JSON.stringify({ query, type }),
    });
  }, []);

  const startQuizSession = useCallback(async (mode: "brand_to_ingredient" | "ingredient_to_brand"): Promise<QuizSession> => {
    return apiFetch<QuizSession>("/quiz/session", {
      method: "POST",
      body: JSON.stringify({ mode }),
    });
  }, []);

  const submitAnswer = useCallback(async (sessionId: string, questionId: string, answer: string): Promise<AnswerResult> => {
    const result = await apiFetch<AnswerResult>(`/quiz/session/${sessionId}/answer`, {
      method: "POST",
      body: JSON.stringify({ questionId, answer }),
    });
    if (result.completed) {
      await qc.invalidateQueries({ queryKey: ["scores"] });
    }
    return result;
  }, [qc]);

  const refetchAll = useCallback(() => {
    refetchDrugs();
    refetchIngredients();
  }, [refetchDrugs, refetchIngredients]);

  const value = useMemo(() => ({
    drugs,
    ingredients,
    isLoadingDrugs,
    isLoadingIngredients,
    createDrug,
    updateDrug,
    deleteDrug,
    createIngredient,
    deleteIngredient,
    searchDrugInfo,
    startQuizSession,
    submitAnswer,
    scores,
    isLoadingScores,
    refetchAll,
  }), [
    drugs, ingredients, isLoadingDrugs, isLoadingIngredients,
    createDrug, updateDrug, deleteDrug, createIngredient, deleteIngredient,
    searchDrugInfo, startQuizSession, submitAnswer, scores, isLoadingScores, refetchAll,
  ]);

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used within AppProvider");
  return ctx;
}
