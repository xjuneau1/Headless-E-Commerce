export interface CartLineItem {
    id: string;
    product_id: number;
    variant_id?: number;
    name: string;
    sku: string;
    quantity: number;
    price: number | string | null;
    calculated_price: number | string | null;
    sale_price: number | string | null;
    list_price: number | string | null;
    image_url?: string;
    url?: string;
}


export interface CartLineItems {
    physical_items: CartLineItem[];
    digital_items: CartLineItem[];
}


export interface Cart {
    id: string;
    line_items: CartLineItems;
    created_time?: string;
    updated_time?: string;
    [key: string]: any;
}

export interface CartResponse {
  data: Cart;
}