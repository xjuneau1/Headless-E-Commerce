import { Money } from "./Money";

export type StorefrontProduct = {
  brand: any;
  entityId: number;
  name: string;
  path?: string;
  view_count?: number
  description: string
  defaultImage?: { url?: string | null; altText?: string | null } | null;

  prices?: {
    price?: Money | null;
    salePrice?: Money | null;
  } | null;

  images?: {
      edges?: {
        node?: {
          url?: string | null;
          altText?: string | null;
          isDefault?: boolean | null;
        } | null;
      }[];
    } | null;
  
  isInStock?: boolean | null;

 
  hasVariantInventory?: boolean | null;

  
  availabilityV2?: {
    status?: string | null;
    description?: string | null;
  } | null;

  categories?: { edges?: { node?: { entityId: number; name?: string | null } }[] } | null;
};
