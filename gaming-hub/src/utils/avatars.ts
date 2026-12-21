export const AVATARS: Record<string, string> = { rocket: '🚀', ghost: '👻', dragon: '🐉', robot: '🤖', fox: '🦊', wizard: '🧙', ninja: '🥷', alien: '👾' };
export const avatarOf = (k: string): string => AVATARS[k] ?? '🎮';
export const CATEGORY_EMOJI: Record<string, string> = { Physics: '🐦', Board: '♟️', Stealth: '🕵️', 'Open World': '🦸', Runner: '🏃', Other: '🎮' };
export const catEmoji = (c: string): string => CATEGORY_EMOJI[c] ?? '🎮';
const TILE = ['#ffe27a', '#b8f0d8', '#ffc6dd', '#c9dcff', '#e3d4ff', '#ffd9b8'];
export const tileColor = (i: number): string => TILE[i % TILE.length];
