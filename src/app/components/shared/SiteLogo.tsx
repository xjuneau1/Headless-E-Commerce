import Image from "next/image";
import { siteConfig } from "@/app/lib/siteConfig";

type SiteLogoProps = {
  variant?: "light" | "dark";
  width?: number;
  height?: number;
  className?: string;
  priority?: boolean;
};

export default function SiteLogo({
  variant = "dark",
  width = 300,
  height = 80,
  className = "",
  priority = false,
}: SiteLogoProps) {
  const src = variant === "light" ? siteConfig.company.logoLight : siteConfig.company.logoDark;

  return (
    <Image
      src={src}
      alt={siteConfig.company.logoAlt}
      width={width}
      height={height}
      priority={priority}
      className={className}
    />
  );
}
