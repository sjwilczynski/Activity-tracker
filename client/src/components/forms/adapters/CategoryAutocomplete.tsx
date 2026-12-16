import { Link } from "@tanstack/react-router";
import { useCommandState } from "cmdk";
import { CheckIcon, ChevronsUpDownIcon } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import type { CategoryOption } from "../../../data";
import { useAvailableCategories } from "../../../data";
import { cn } from "../../../utils/cn";
import { fuzzyFilter } from "../../../utils/fuzzyFilter";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "../../ui/command";
import { Label } from "../../ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "../../ui/popover";

type CategoryAutocompleteProps = {
  value: CategoryOption;
  onChange: (value: CategoryOption) => void;
  onBlur: () => void;
  error?: string;
  label: string;
  autoFocus?: boolean;
  hideLabel?: boolean;
  triggerClassName?: string;
};

/**
 * Renders the selectable activity options inside a {@link Command}.
 *
 * While the user is searching we render a single flat list (no
 * `CommandGroup`s) so cmdk ranks every option against each other and surfaces
 * the closest match first. cmdk only sorts items within their own group, so
 * keeping the category groups during search could push a closer match below
 * weaker matches that happen to share a group with a strong one. When browsing
 * (empty query) we keep the category headings for context.
 */
const CategoryOptions = ({
  availableCategories,
  selectedName,
  onSelect,
}: {
  availableCategories: CategoryOption[];
  selectedName: string;
  onSelect: (option: CategoryOption) => void;
}) => {
  const isSearching = useCommandState(
    (state) => state.search.trim().length > 0
  );

  const renderItem = (option: CategoryOption) => (
    <CommandItem
      key={option.name}
      value={option.name}
      onSelect={() => onSelect(option)}
    >
      <CheckIcon
        className={cn(
          "mr-2 size-4",
          selectedName === option.name ? "opacity-100" : "opacity-0"
        )}
      />
      {option.name}
    </CommandItem>
  );

  if (isSearching) {
    return <>{availableCategories.map(renderItem)}</>;
  }

  const grouped = availableCategories.reduce<Record<string, CategoryOption[]>>(
    (acc, option) => {
      const group = option.categoryName || "Other";
      (acc[group] ??= []).push(option);
      return acc;
    },
    {}
  );

  return (
    <>
      {Object.entries(grouped).map(([groupName, options]) => (
        <CommandGroup key={groupName} heading={groupName}>
          {options.map(renderItem)}
        </CommandGroup>
      ))}
    </>
  );
};

export const CategoryAutocomplete = ({
  value,
  onChange,
  onBlur,
  error,
  label,
  autoFocus,
  hideLabel = false,
  triggerClassName,
}: CategoryAutocompleteProps) => {
  const { availableCategories, isLoading } = useAvailableCategories();
  const [open, setOpen] = useState(false);
  const id = useId();
  const errorId = `${id}-error`;
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (autoFocus) {
      const timer = setTimeout(() => triggerRef.current?.focus(), 50);
      return () => clearTimeout(timer);
    }
  }, [autoFocus]);

  return (
    <div className="space-y-1.5">
      {!hideLabel && <Label htmlFor={id}>{label}</Label>}
      <Popover
        open={open}
        onOpenChange={(isOpen) => {
          setOpen(isOpen);
          if (!isOpen) onBlur();
        }}
      >
        <PopoverTrigger asChild>
          <button
            ref={triggerRef}
            id={id}
            type="button"
            role="combobox"
            aria-expanded={open}
            aria-label={hideLabel ? label : undefined}
            aria-invalid={!!error}
            aria-errormessage={error ? errorId : undefined}
            className={cn(
              "flex h-9 w-full items-center justify-between rounded-md border border-input bg-(--color-input-background) px-3 py-2 text-sm shadow-xs",
              "focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:border-ring",
              "aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40",
              "disabled:cursor-not-allowed disabled:opacity-50",
              !value.name && "text-muted-foreground",
              triggerClassName
            )}
          >
            <span className="truncate">
              {value.name || "Search activities..."}
            </span>
            <ChevronsUpDownIcon className="ml-2 size-4 shrink-0 opacity-60" />
          </button>
        </PopoverTrigger>
        <PopoverContent
          className="w-(--radix-popover-trigger-width) p-0"
          align="start"
          sideOffset={4}
        >
          <Command filter={fuzzyFilter}>
            <CommandInput placeholder="Search activities..." />
            <CommandList>
              {isLoading ? (
                <div className="py-6 text-center text-sm text-muted-foreground">
                  Loading...
                </div>
              ) : availableCategories.length === 0 ? (
                <div className="space-y-2 px-4 py-5 text-center">
                  <p className="text-sm text-muted-foreground">
                    No activity names set up yet.
                  </p>
                  <Link
                    to="/settings"
                    onClick={() => setOpen(false)}
                    className="inline-flex text-sm font-medium text-primary underline underline-offset-4 hover:opacity-80"
                  >
                    Manage categories in Settings
                  </Link>
                </div>
              ) : (
                <>
                  <CommandEmpty>No activity found.</CommandEmpty>
                  <CategoryOptions
                    availableCategories={availableCategories}
                    selectedName={value.name}
                    onSelect={(option) => {
                      onChange(option);
                      setOpen(false);
                    }}
                  />
                </>
              )}
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
      {error && (
        <p id={errorId} role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
};
