import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "cn";

type ChoiceProps = {
  label: string;
  id?: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
  className?: string;
};

export function Choice({ label, id, value, options, onChange, className }: ChoiceProps) {
  return (
    <Select
      items={options}
      value={value}
      onValueChange={(next) => {
        if (next !== null) onChange(next);
      }}
    >
      <SelectTrigger id={id} aria-label={label} className={cn("min-w-0 max-w-full", className)}>
        <SelectValue className="block min-w-0 truncate" />
      </SelectTrigger>
      <SelectContent
        align="start"
        alignItemWithTrigger={false}
        className="max-w-[calc(100vw-2rem)]"
      >
        <SelectGroup>
          {options.map((item) => (
            <SelectItem key={item.value} value={item.value}>
              <span className="whitespace-normal [overflow-wrap:anywhere]">{item.label}</span>
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  );
}
