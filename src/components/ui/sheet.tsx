import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function Sheet({
  open,
  onOpenChange,
  title,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  children: ReactNode;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="animate-fade-in fixed inset-0 z-50 bg-background/70 no-print" />
        <Dialog.Content
          className={cn(
            "animate-sheet-up fixed inset-x-0 bottom-0 z-50 flex max-h-[92dvh] flex-col rounded-t-2xl border-t border-border bg-surface shadow-2xl no-print",
            "sm:inset-y-0 sm:right-auto sm:left-0 sm:max-h-none sm:w-[min(100%,24rem)] sm:rounded-none sm:border-t-0 sm:border-r",
          )}
        >
          <div className="flex items-center justify-between border-b border-border px-4 py-2 sm:py-3">
          <span aria-hidden="true" className="absolute top-1.5 left-1/2 h-1 w-10 -translate-x-1/2 rounded-full bg-border sm:hidden" />
            <Dialog.Title className="text-sm font-semibold">{title}</Dialog.Title>
            <Dialog.Description className="sr-only">{title}</Dialog.Description>
            <Dialog.Close
              aria-label="Close"
              className="inline-flex size-11 items-center justify-center rounded-md text-muted hover:bg-surface-elevated hover:text-foreground sm:size-9"
            >
              <X className="size-4" />
            </Dialog.Close>
          </div>
          <div className="pb-safe min-h-0 flex-1 overflow-y-auto">{children}</div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
