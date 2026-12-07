export type CoachText = { uk: string; en: string };
export type CoachHint = { de: string; uk: string; en: string };
export type CoachCategory = "greetings" | "conversation" | "shopping" | "transport" | "housing" | "health" | "office" | "work" | "social" | "problems";
export type CoachScenario = {
  id: string;
  category: CoachCategory;
  level: "A1" | "A2";
  emoji: string;
  place: CoachText;
  task: CoachText;
  prompt: string;
  keywords: string[][];
  models: string[];
  hints: CoachHint[];
};
export declare const COACH_SCENARIOS: CoachScenario[];
export declare const COACH_IDS: Set<string>;
export declare function coachScenario(id: string): CoachScenario | null;
