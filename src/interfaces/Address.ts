export interface Address {
  id: number;
  first_name: string;
  last_name: string;
  address1: string;
  city: string;
  state_or_province: string;
  postal_code: string;
  country_code: string;
  phone?: string;
}
