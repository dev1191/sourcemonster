import * as React from "react";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from "./drawer";

interface AppDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  swipeDirection?: "left" | "right" | "up" | "down";
  contentClassName?: string;
  children?: React.ReactNode;
  footer?: React.ReactNode;
}

export function AppDrawer({
  open,
  onOpenChange,
  title,
  description,
  swipeDirection = "right",
  contentClassName = "sm:max-w-2xl w-full",
  children,
  footer,
}: AppDrawerProps) {
  return (
    <Drawer open={open} onOpenChange={onOpenChange} swipeDirection={swipeDirection}>
      <DrawerContent className={contentClassName}>
        <DrawerHeader>
          <DrawerTitle>{title}</DrawerTitle>
          {description && <DrawerDescription>{description}</DrawerDescription>}
        </DrawerHeader>
        <div className="flex-1 overflow-y-auto px-4">{children}</div>
        {footer && (
          <DrawerFooter>
            {footer}
            <DrawerClose />
          </DrawerFooter>
        )}
      </DrawerContent>
    </Drawer>
  );
}
