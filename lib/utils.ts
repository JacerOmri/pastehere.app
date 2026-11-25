import type { DetectTypeResult } from './types';

export function detectType(text: string): DetectTypeResult {
  const trimmed = text.trim();
  if (!trimmed) return 'text';

  try {
    const url = new URL(trimmed);
    if (url.protocol === 'http:' || url.protocol === 'https:') {
      return 'link';
    }
  } catch {
  }

  const codePatterns = [
    /^(const|let|var|function|class|import|export|async|await|return|if|else|for|while|switch|try|catch)\b/m,
    /[{;}]=/,
    /=>/,
    /\(\s*\)\s*=>/,
    /function\s*\(/,
    /^(def|class|import|from|if|else|elif|for|while|try|except)\b/m,
  ];

  for (const pattern of codePatterns) {
    if (pattern.test(trimmed)) {
      return 'code';
    }
  }

  return 'text';
}

export function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function prettySize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function relativeTime(timestamp: number): string {
  const diff = Math.floor((Date.now() - timestamp) / 1000);

  if (diff < 5) return 'just now';
  if (diff < 60) return `${diff}s ago`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

export function cn(...classes: (string | false | undefined | null)[]): string {
  return classes.filter(Boolean).join(' ');
}
