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
  /** Path in the `cow-photos` Storage bucket once uploaded; null until the sync engine uploads it. */
  storagePath: string | null;
  updatedAt: number;
  deletedAt: number | null;
}

export interface GeoPoint {
  latitude: number;
  longitude: number;
}

export interface Note {
  id: string;
  text: string;
  createdAt: number;
  isCheckIn?: boolean;
  location?: GeoPoint | null;
  updatedAt: number;
  deletedAt: number | null;
}

export interface Cow {
  id: string;
  tagColor: TagColor;
  tagNumber: string;
  createdAt: number;
  photos: Photo[];
  profilePhotoId: string | null;
  notes: Note[];
  updatedAt: number;
  deletedAt: number | null;
}
