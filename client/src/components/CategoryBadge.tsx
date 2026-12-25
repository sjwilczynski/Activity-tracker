import { cn } from "../utils/cn";
import { getCategoryColorToken } from "../utils/colors";

type Props = {
  name: string;
  active?: boolean;
  className?: string;
};

export function CategoryBadge({ name, active = true, className }: Props) {
  const normalizedName = name.trim();
  if (!normalizedName) return null;
  const token = getCategoryColorToken(normalizedName, active);
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold whitespace-nowrap shrink-0",
        token.badgeClassName,
        className
      )}
    >
      {normalizedName}
    </span>
  );
}
