// Expo-sqlite type declarations
// The expo-sqlite npm package ships .d.ts.map but not the actual .d.ts files.
// This ambient declaration provides the types used in this project.

declare module 'expo-sqlite' {
  export interface SQLiteRunResult {
    lastInsertRowId: number;
    changes: number;
  }

  export interface SQLiteDatabase {
    execSync(sql: string): void;
    runSync(sql: string, ...params: any[]): SQLiteRunResult;
    getAllSync<T = any>(sql: string, ...params: any[]): T[];
    getFirstSync<T = any>(sql: string, ...params: any[]): T | null;
    closeSync(): void;
    withTransactionSync(task: () => void): void;
  }

  export function openDatabaseSync(
    databaseName: string,
    options?: { name?: string },
    directory?: string,
  ): SQLiteDatabase;

  export const SQLiteProvider: React.FC<{
    databaseName: string;
    onInit?: (db: SQLiteDatabase) => void | Promise<void>;
    children: React.ReactNode;
  }>;

  export function useSQLiteContext(): SQLiteDatabase;
}
