import Image from "next/image";
import { readdir } from "node:fs/promises";
import path from "node:path";

type LogoBannerProps = {
  brandNames: string[];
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

export default async function LogoBanner({ brandNames }: LogoBannerProps) {
  const logosDir = path.join(process.cwd(), "public", "images", "logobanner");
  const files = await readdir(logosDir);

  const availableLogoByKey = new Map<string, string>();
  for (const file of files) {
    const ext = path.extname(file).toLowerCase();
    if (!LOGO_EXTENSIONS.has(ext)) continue;

    const stem = file.slice(0, -ext.length);
    const key = normalizeBrandKey(stem);
    if (!key) continue;

    availableLogoByKey.set(key, `/images/logobanner/${file}`);

    // Also index common naming variants like "mattei-logo" -> "mattei".
    const withoutLogoSuffix = key.replace(/logo$/i, "");
    if (withoutLogoSuffix && withoutLogoSuffix !== key) {
      availableLogoByKey.set(withoutLogoSuffix, `/images/logobanner/${file}`);
    }
  }

  const uniqueBrands = Array.from(new Set(brandNames.map((name) => name.trim()).filter(Boolean)));
  const logos = uniqueBrands
    .map((brandName) => {
      const directCandidate = getCandidateKeys(brandName).find((key) => availableLogoByKey.has(key));
      const normalizedBrandKey = normalizeBrandKey(brandName);
      const fuzzyCandidate = Array.from(availableLogoByKey.keys()).find((key) =>
        normalizedBrandKey.includes(key) || key.includes(normalizedBrandKey)
      );
      const candidate = directCandidate ?? fuzzyCandidate;
      if (!candidate) return null;

      return {
        src: availableLogoByKey.get(candidate) as string,
        alt: `${brandName} logo`,
      };
    })
    .filter((logo): logo is { src: string; alt: string } => !!logo);

  if (logos.length === 0) return null;

  return (
    <section className="w-full bg-gradient-to-br from-[#102841] via-[#163554] to-[#0f2840] py-14 md:py-20">
      <div className="mx-auto w-full max-w-[1400px] px-4 md:px-8">
        <div className="mb-8 md:mb-10 text-center">
          <h2 className="text-3xl font-semibold tracking-tight text-white sm:text-4xl md:text-5xl">
            Brands We Carry
          </h2>
          <p className="mx-auto mt-3 max-w-3xl text-sm text-white/75 md:text-base">
            Factory-grade support for the compressor and air system manufacturers your team already trusts.
          </p>
        </div>

        <div className="flex flex-wrap justify-center gap-4">
          {logos.map((logo) => (
            <div
              key={logo.src}
              className="group flex w-[170px] sm:w-[190px] lg:w-[210px] min-h-[96px] items-center justify-center rounded-xl border border-white/12 bg-white/[0.07] px-4 py-3 shadow-[0_8px_24px_rgba(0,0,0,0.14)] backdrop-blur-sm transition duration-300 ease-out hover:-translate-y-0.5 hover:border-white/25 hover:bg-white/[0.11]"
            >
              <Image
                src={logo.src}
                alt={logo.alt}
                width={170}
                height={80}
                loading="lazy"
                className="h-auto max-h-14 w-auto object-contain transition duration-300 ease-out group-hover:scale-[1.03]"
              />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
