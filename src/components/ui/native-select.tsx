import * as React from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "./select";

interface NativeSelectProps {
  id?: string;
  name?: string;
  value?: string;
  defaultValue?: string;
  className?: string;
  children?: React.ReactNode;
}

export function NativeSelect({
  id,
  name,
  value,
  defaultValue,
  className,
  children,
}: NativeSelectProps) {
  return (
    <Select name={name} value={value} defaultValue={defaultValue}>
      <SelectTrigger id={id} className={className}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>{children}</SelectContent>
    </Select>
  );
}

export function NativeSelectOption({
  value,
  children,
}: {
  value: string;
  selected?: boolean;
  children?: React.ReactNode;
}) {
  return <SelectItem value={value}>{children}</SelectItem>;
}
