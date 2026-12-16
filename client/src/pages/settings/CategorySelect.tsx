import {
  NativeSelect,
  NativeSelectOption,
} from "../../components/ui/native-select";
import type { Category } from "../../data";

export function CategorySelect({
  categoryId,
  categories,
  onValueChange,
  className,
  disabled,
  ariaLabel = "Select category",
}: {
  categoryId: string | undefined;
  categories: Category[];
  onValueChange: (value: string) => void;
  className?: string;
  disabled?: boolean;
  ariaLabel?: string;
}) {
  const selectedValue =
    categoryId && categories.some((cat) => cat.id === categoryId)
      ? categoryId
      : "";

  return (
    <NativeSelect
      value={selectedValue}
      onChange={(e) => {
        if (!disabled && e.target.value) onValueChange(e.target.value);
      }}
      onMouseDown={(e) => {
        if (disabled) e.preventDefault();
      }}
      onKeyDown={(e) => {
        if (
          disabled &&
          e.key !== "Tab" &&
          !e.ctrlKey &&
          !e.metaKey &&
          !e.altKey
        ) {
          e.preventDefault();
        }
      }}
      aria-disabled={disabled || undefined}
      wrapperClassName={className}
      className="w-full"
      aria-label={ariaLabel}
    >
      <NativeSelectOption value="" disabled>
        Select category
      </NativeSelectOption>
      {categories.map((cat) => (
        <NativeSelectOption key={cat.id} value={cat.id}>
          {cat.name} ({cat.active ? "active" : "inactive"})
        </NativeSelectOption>
      ))}
    </NativeSelect>
  );
}
