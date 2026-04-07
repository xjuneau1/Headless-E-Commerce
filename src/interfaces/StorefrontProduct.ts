import { Money } from "./Money";

export type StorefrontOptionValue = {
  entityId?: number | null;
  label?: string | null;
};

export type StorefrontOptionNode = {
  entityId?: number | null;
  displayName?: string | null;
  isRequired?: boolean | null;
  values?: {
    edges?: { node?: StorefrontOptionValue | null }[];
  } | null;
  optionValues?: {
    edges?: { node?: StorefrontOptionValue | null }[];
  } | null;
};

export type StorefrontOptionConnection = {
  edges?: { node?: StorefrontOptionNode | null }[];
};

export type StorefrontBrand = {
  entityId?: number | null;
  name?: string | null;
  path?: string | null;
  defaultImage?: { url?: string | null } | null;
};

export type StorefrontVariant = {
  id?: number | string | null;
  entityId?: number | null;
  sku?: string | null;
  isPurchasable?: boolean | null;
  defaultImage?: { url?: string | null; altText?: string | null } | null;
  prices?: {
    price?: Money | null;
    salePrice?: Money | null;
  } | null;
  options?: StorefrontOptionConnection | null;
  inventory?: {
    isInStock?: boolean | null;
    aggregated?: {
      availableToSell?: number | null;
      warningLevel?: number | null;
    } | null;
  } | null;
};

export type StorefrontProduct = {
  entityId: number;
  name: string;
  path?: string;
  sku?: string | null;
  view_count?: number;
  description: string;
  plainTextDescription?: string | null;
  brand?: StorefrontBrand | null;
  options?: StorefrontOptionConnection | null;
  productOptions?: StorefrontOptionConnection | null;
  variants?: { edges?: { node?: StorefrontVariant | null }[] } | StorefrontVariant[] | null;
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
  reviewSummary?: {
    numberOfReviews?: number | null;
    summationOfRatings?: number | null;
  } | null;
  isInStock?: boolean | null;
  hasVariantInventory?: boolean | null;
  availabilityV2?: {
    status?: string | null;
    description?: string | null;
  } | null;
  categories?: {
    edges?: { node?: { entityId: number; name?: string | null } | null }[];
  } | null;
};
