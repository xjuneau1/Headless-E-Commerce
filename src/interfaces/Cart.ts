export interface CartLineItem {
    id: string;                
    product_id: number;         
    variant_id?: number;        
    name?: string;
    sku?: string;
    quantity: number;
    price?: number;
    [key: string]: any;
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