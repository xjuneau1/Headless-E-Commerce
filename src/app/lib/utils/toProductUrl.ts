export default function toProductUrl(path?: string) {
    if (!path) return "/products";
    const cleaned = path.startsWith("/") ? path : `/${path}`;
    const noTrailing = cleaned.endsWith("/") ? cleaned.slice(0, -1) : cleaned;
    return `/products${noTrailing}`;
  }
