import type { TagColor } from '@/types/cattle';

export interface TagColorConfig {
  name: TagColor;
  /** Shorthand used on ear tags, e.g. "Y" for Yellow, "BK" for Black. */
  letter: string;
  swatch: string;
  onSwatch: string;
}

export const TAG_COLORS: TagColorConfig[] = [
  { name: 'Yellow', letter: 'Y', swatch: '#F2C230', onSwatch: '#3A2E00' },
  { name: 'Orange', letter: 'O', swatch: '#E8892E', onSwatch: '#3A2200' },
  { name: 'Red', letter: 'R', swatch: '#DB4437', onSwatch: '#FFFFFF' },
  { name: 'Pink', letter: 'PK', swatch: '#E0609C', onSwatch: '#FFFFFF' },
  { name: 'Purple', letter: 'P', swatch: '#8A4FD1', onSwatch: '#FFFFFF' },
  { name: 'Blue', letter: 'B', swatch: '#3C7FE0', onSwatch: '#FFFFFF' },
  { name: 'Green', letter: 'G', swatch: '#3FA55A', onSwatch: '#FFFFFF' },
  { name: 'White', letter: 'W', swatch: '#F5F5F0', onSwatch: '#20201C' },
  { name: 'Black', letter: 'BK', swatch: '#2A2A2A', onSwatch: '#FFFFFF' },
];

export function tagColorConfig(name: TagColor): TagColorConfig {
  const config = TAG_COLORS.find((color) => color.name === name);
  if (!config) throw new Error(`Unknown tag color: ${name}`);
  return config;
}

export function formatTag(tagColor: TagColor, tagNumber: string): string {
  return `${tagColorConfig(tagColor).letter}${tagNumber}`;
}
