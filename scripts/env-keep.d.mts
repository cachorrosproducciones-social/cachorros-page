export function lastWins(text: string): string[];
export function keptLines(text: string): string[];
export function envExtras(previous: string, newKey: () => string): { local: string[]; docker: string[] };
export function withoutOverridden(generated: string[], kept: string[]): string[];
export function dockerEnv(localText: string): string;
export function envValue(text: string, name: string): string | undefined;
