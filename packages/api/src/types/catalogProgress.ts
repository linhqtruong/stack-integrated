/** Shared shape for paginated SWAPI list progress (people, planets, etc.). */
export type CatalogListProgress = { phase: "list"; page: number; totalPages: number | null };
