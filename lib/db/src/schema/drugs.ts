import { pgTable, text, serial, integer, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const activeIngredientsTable = pgTable("active_ingredients", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertActiveIngredientSchema = createInsertSchema(activeIngredientsTable).omit({ id: true, createdAt: true });
export type InsertActiveIngredient = z.infer<typeof insertActiveIngredientSchema>;
export type ActiveIngredient = typeof activeIngredientsTable.$inferSelect;

export const drugsTable = pgTable("drugs", {
  id: serial("id").primaryKey(),
  brandName: text("brand_name").notNull(),
  drugGroup: text("drug_group"),
  indications: text("indications"),
  contraindications: text("contraindications"),
  sideEffects: text("side_effects"),
  mechanism: text("mechanism"),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertDrugSchema = createInsertSchema(drugsTable).omit({ id: true, createdAt: true });
export type InsertDrug = z.infer<typeof insertDrugSchema>;
export type Drug = typeof drugsTable.$inferSelect;

export const drugIngredientsTable = pgTable("drug_ingredients", {
  id: serial("id").primaryKey(),
  drugId: integer("drug_id").notNull().references(() => drugsTable.id, { onDelete: "cascade" }),
  ingredientId: integer("ingredient_id").notNull().references(() => activeIngredientsTable.id, { onDelete: "cascade" }),
});

export const quizScoresTable = pgTable("quiz_scores", {
  id: serial("id").primaryKey(),
  mode: text("mode").notNull(),
  score: integer("score").notNull(),
  totalQuestions: integer("total_questions").notNull(),
  percentage: integer("percentage").notNull(),
  completedAt: timestamp("completed_at").defaultNow().notNull(),
});

export type QuizScore = typeof quizScoresTable.$inferSelect;
