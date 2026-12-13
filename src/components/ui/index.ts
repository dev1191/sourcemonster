export { default as Button } from "./Button.astro";
export { default as Card } from "./Card.astro";
export { default as Table } from "./Table.astro";
export type { TableFilterItem, TablePaginationConfig } from "./Table.astro";
export { default as Dropzone } from "./Dropzone.astro";
export { default as Toast } from "./Toast.astro";
export { default as ConfirmDialog } from "./ConfirmDialog.astro";
export { default as HtmlEditor } from "./HtmlEditor.astro";
export { default as DatePicker } from "./DatePicker.astro";
export { default as InputLabel } from "./InputLabel.astro";
export { default as ThemeToggle } from "../ui/ThemeToggle.astro";
export { Toaster, toast } from "../ui/toast";

// Starwind Dialog primitives
export {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "../ui/dialog";

// Direct Starwind primitives
export {
  Table as StarwindTable,
  TableBody,
  TableCaption,
  TableCell,
  TableFoot,
  TableHead,
  TableHeader,
  TableRow,
} from "../ui/table";
export { default as StarwindButton } from "../ui/Button.astro";
export { default as StarwindThemeToggle } from "../ui/ThemeToggle.astro";
export {
  Card as StarwindCard,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
  CardAction,
} from "../ui/card";

// Pagination primitives
export {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "../ui/pagination";
