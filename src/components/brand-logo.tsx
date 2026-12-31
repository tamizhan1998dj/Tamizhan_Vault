import Link from "next/link";
import { cn } from "@/lib/utils";

export function BrandLogo({
  className,
  showText = true,
  href = "/",
  size = "default",
}: {
  className?: string;
  showText?: boolean;
  href?: string | null;
  size?: "sm" | "default" | "lg";
}) {
  const iconSize =
    size === "sm" ? "h-7 w-7" : size === "lg" ? "h-10 w-10" : "h-8 w-8";
  const textSize =
    size === "sm" ? "text-sm" : size === "lg" ? "text-xl" : "text-base";

  const content = (
    <span className={cn("group inline-flex items-center gap-2.5 select-none", className)}>
      <span
        className={cn(
          "relative flex items-center justify-center rounded-[10px] bg-gradient-to-br from-primary to-primary-hover text-primary-foreground shadow-sm vault-glow shrink-0 transition-transform duration-300 group-hover:scale-110 group-hover:rotate-6",
          iconSize
        )}
        aria-hidden="true"
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          className="h-[60%] w-[60%]"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            d="M12 2.5L20.5 7.4V16.6L12 21.5L3.5 16.6V7.4L12 2.5Z"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <rect
            x="9.2"
            y="10.2"
            width="5.6"
            height="4.6"
            rx="1.1"
            fill="currentColor"
          />
          <path
            d="M10.2 10.2V8.8a1.8 1.8 0 0 1 3.6 0v1.4"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </svg>
      </span>
      {showText && (
        <span className={cn("font-semibold tracking-tight text-foreground transition-colors", textSize)}>
          Tamizhan <span className="text-primary">Vault</span>
        </span>
      )}
    </span>
  );

  if (!href) return content;

  return (
    <Link href={href} className="inline-flex items-center rounded-[10px] focus-visible:outline-none">
      {content}
    </Link>
  );
}
