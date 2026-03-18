export interface Category {
    id: number;
    parent_id: number;
    name: string;
    description: string;
    views: number;
    sort_order: number;
    page_title: string;
    search_keywords: string;
    meta_keywords: string[];
    meta_description: string;
    layout_file: string;
    is_visible: boolean;
    default_product_sort: string;
    custom_url: {
        url: string;
        is_customized: boolean;
    };
    image_url: string;
}
