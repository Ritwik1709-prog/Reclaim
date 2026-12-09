import type { ItemCategory } from '../types/api';

export const CATEGORY_OPTIONS: Array<{ value: ItemCategory; label: string }> = [
  { value: 'electronics', label: 'Electronics' },
  { value: 'bags', label: 'Bags & Backpacks' },
  { value: 'identification_cards', label: 'Identification Cards' },
  { value: 'keys', label: 'Keys & Keycards' },
  { value: 'wallets', label: 'Wallets & Purses' },
  { value: 'books', label: 'Books & Notebooks' },
  { value: 'accessories', label: 'Accessories & Wearables' },
  { value: 'clothing', label: 'Clothing & Outerwear' },
  { value: 'other', label: 'Other Belongings' }
];

export const CAMPUS_ZONE_OPTIONS = [
  'Main Library',
  'Engineering Block',
  'Science Complex',
  'Student Center',
  'Cafeteria & Dining Hall',
  'Sports & Recreation Center',
  'Hostel / Residence Halls',
  'Auditorium & Arts Wing',
  'Parking & Transit Hub',
  'Campus Security & Admin Building'
] as const;

export const COLOR_SUGGESTIONS = [
  'Black',
  'Gray',
  'Silver',
  'White',
  'Blue',
  'Navy',
  'Red',
  'Green',
  'Brown',
  'Tan',
  'Yellow',
  'Pink',
  'Purple'
] as const;

export function formatCategoryLabel(category: string): string {
  return (
    CATEGORY_OPTIONS.find((c) => c.value === category)?.label ??
    category.replace(/_/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase())
  );
}

export function formatStatusLabel(status: string): string {
  return status.replace(/_/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase());
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat('en-US', {
    dateStyle: 'medium',
    timeStyle: 'short'
  }).format(date);
}
