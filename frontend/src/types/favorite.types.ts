/**
 * Favorite types — vendors and menu items
 */

export interface FavoriteDTO {
  id: string;
  type: 'VENDOR' | 'MENU_ITEM';
  vendorId: string;
  vendorName: string;
  vendorDescription: string;
  vendorAddress: string;
  rating: number | null;
  vendorActive: boolean;
  // Menu item fields (null for vendor favorites)
  menuItemId?: string;
  menuItemName?: string;
  menuItemPriceCents?: number;
  menuItemImageUrl?: string;
  createdAt: string;
}
