export function keptLines(text: string): string[];
export function envExtras(previous: string, newKey: () => string): { local: string[]; docker: string[] };
