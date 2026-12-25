export const NAME: string;
export const HOME_TEXT: string;
export function summary(text?: string, max?: number): string;
export function fullTitle(title: string, look?: { sep?: string; short?: string; bare?: boolean }, college?: string): string;
export function addressKey(path: string): string;
export const SECTIONS: Record<string, [title: string, text: string]>;
