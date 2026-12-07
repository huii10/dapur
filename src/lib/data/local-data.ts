import type { Meal } from "./types";

export type DapurLocalData = {
  selected: string[];
  staples: string[];
  saved: Meal[];
};

const STORAGE_KEY = "dapurmate-frontend-v1";

const DEFAULT_LOCAL_DATA: DapurLocalData = {
  selected: [],
  staples: [],
  saved: [],
};

export function loadLocalData(): DapurLocalData {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return DEFAULT_LOCAL_DATA;

  try {
    const value = JSON.parse(raw);

    if (value?.version === 1) {
      return {
        selected: Array.isArray(value.selected) ? value.selected : [],
        staples: Array.isArray(value.staples) ? value.staples : [],
        saved: Array.isArray(value.saved) ? value.saved : [],
      };
    }
  } catch (error) {
    console.error("Failed to parse DapurMate local data:", error);
  }

  return DEFAULT_LOCAL_DATA;
}

export function saveLocalData(localData: DapurLocalData): void {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({
      version: 1,
      ...localData,
    })
  );
}

export function deleteLocalData(): void {
  localStorage.removeItem(STORAGE_KEY);
}
