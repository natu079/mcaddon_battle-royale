// Bedrock のスクリプトエンジンが提供するグローバル console。
// lib に DOM / Node を入れずに型だけ補う。
declare const console: {
  log(...args: unknown[]): void;
  warn(...args: unknown[]): void;
  error(...args: unknown[]): void;
};
