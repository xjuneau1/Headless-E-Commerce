import Image from "next/image";
import Link from "next/link";
import { readdir } from "node:fs/promises";
import path from "node:path";

type LogoBannerProps = {
  brandNames: string[];
  title?: string;
  description?: string;
  helperText?: string;
};

const LOGO_EXTENSIONS = new Set([".png", ".jpg", ".jpeg", ".webp", ".svg", ".gif"]);

const BRAND_FILE_ALIASES: Record<string, string[]> = {
  chicagopneumatic: ["chicagopneumatic", "cp"],
  atlascopco: ["atlascopco", "ac"],
  mattei: ["mattei", "matteilogo"],
  sullivanpalatek: ["sullivanpalatek"],
  gardnerdenver: ["gardnerdenver"],
};

function normalizeBrandKey(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "").trim();
}

function getCandidateKeys(brandName: string): string[] {
  const normalized = normalizeBrandKey(brandName);
  const aliases = BRAND_FILE_ALIASES[normalized] ?? [];
  return [normalized, ...aliases].filter(Boolean);
}

export default async function LogoBanner({
  brandNames,
  title = "Brands in your catalog",
  description = "Brand filters are generated from your connected store data and matched to any logo assets you add.",
  helperText = "Select a brand to jump directly into matching products.",
}: LogoBannerProps) {
  const logoBannerDir = process.env.LOGO_BANNER_DIR ?? "images/logobanner";
  const logosDir = path.join(process.cwd(), "public", logoBannerDir);
  let files: string[] = [];
  try {
    files = await readdir(logosDir);
  } catch {
    return null;
  }

  const availableLogoByKey = new Map<string, string>();
  for (const file of files) {
    const ext = path.extname(file).toLowerCase();
    if (!LOGO_EXTENSIONS.has(ext)) continue;

    const stem = file.slice(0, -ext.length);
    const key = normalizeBrandKey(stem);
    if (!key) continue;

    availableLogoByKey.set(key, `/${logoBannerDir}/${file}`);

    const withoutLogoSuffix = key.replace(/logo$/i, "");
    if (withoutLogoSuffix && withoutLogoSuffix !== key) {
      availableLogoByKey.set(withoutLogoSuffix, `/${logoBannerDir}/${file}`);
    }
  }

  const uniqueBrands = Array.from(new Set(brandNames.map((name) => name.trim()).filter(Boolean)));
  const logos = uniqueBrands
    .map((brandName) => {
      const directCandidate = getCandidateKeys(brandName).find((key) => availableLogoByKey.has(key));
      const normalizedBrandKey = normalizeBrandKey(brandName);
      const fuzzyCandidate = Array.from(availableLogoByKey.keys()).find(
        (key) => normalizedBrandKey.includes(key) || key.includes(normalizedBrandKey)
      );
      const candidate = directCandidate ?? fuzzyCandidate;
      if (!candidate) return null;

      return {
        src: availableLogoByKey.get(candidate) as string,
        alt: `${brandName} logo`,
        brandName,
      };
    })
    .filter((logo): logo is { src: string; alt: string; brandName: string } => !!logo);

  if (logos.length === 0) return null;

  return (
    <section className="relative w-full overflow-hidden bg-[radial-gradient(circle_at_top_left,_rgba(143,178,217,0.18),_transparent_0),linear-gradient(135deg,var(--theme-nav)_0%,var(--theme-primary)_52%,var(--theme-primary-dark)_100%)] py-16 md:py-20">
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -top-12 left-8 h-36 w-36 rounded-full bg-[var(--theme-accent)]/15 blur-3xl" />
        <div className="absolute bottom-0 right-10 h-40 w-40 rounded-full bg-white/8 blur-3xl" />
      </div>

      <div className="relative mx-auto w-full max-w-[1500px] px-4 md:px-8 xl:px-10">
        <div className="mb-10 text-center md:mb-12">
          <h2 className="mt-3 text-3xl font-semibold tracking-tight text-white sm:text-4xl md:text-5xl">
            {title}
          </h2>
          <div className="mx-auto mt-4 h-px w-24 bg-gradient-to-r from-transparent via-[var(--theme-accent)] to-transparent" />
          <p className="mx-auto mt-4 max-w-3xl text-sm leading-6 text-white/78 md:text-base">
            {description}
          </p>
          <p className="mx-auto mt-2 max-w-2xl text-xs font-medium tracking-[0.04em] text-white/80 md:text-sm">
            {helperText}
          </p>
        </div>

        <div className="mx-auto flex max-w-[1280px] flex-wrap justify-center gap-3">
          {logos.map((logo) => (
            <Link
              key={logo.src}
              href={{ pathname: "/products", query: { brand: logo.brandName } }}
              className="group flex min-h-[104px] w-[170px] items-center justify-center border border-white/12 bg-white/[0.08] px-4 py-4 shadow-[0_10px_26px_rgba(0,0,0,0.16)] backdrop-blur-md transition duration-300 ease-out hover:-translate-y-1 hover:border-[var(--theme-accent)]/40 hover:bg-white/[0.12] hover:shadow-[0_18px_34px_rgba(0,0,0,0.2)] sm:min-h-[110px] sm:w-[190px] lg:w-[210px]"
              aria-label={`View ${logo.brandName} products`}
            >
              <Image
                src={logo.src}
                alt={logo.alt}
                width={170}
                height={80}
                loading="lazy"
                className="h-auto max-h-14 w-auto object-contain opacity-95 transition duration-300 ease-out group-hover:scale-[1.04] group-hover:opacity-100 sm:max-h-16"
              />
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
