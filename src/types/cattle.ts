export type TagColor =
  | 'Yellow'
  | 'Red'
  | 'Blue'
  | 'Green'
  | 'Orange'
  | 'White'
  | 'Black'
  | 'Purple'
  | 'Pink';

export interface Photo {
  id: string;
  uri: string;
  createdAt: number;
}

export interface Note {
  id: string;
  text: string;
  createdAt: number;
}

export interface Cow {
  id: string;
  tagColor: TagColor;
  tagNumber: string;
  createdAt: number;
  photos: Photo[];
  notes: Note[];
}
