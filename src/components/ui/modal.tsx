import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function Modal({
  open,
  onOpenChange,
  title,
  description = "Save, load, or delete named warehouse layouts.",
  children,
  className,
  bodyClassName,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="animate-fade-in fixed inset-0 z-50 bg-background/70 no-print" />
        <Dialog.Content
          className={cn(
            "animate-sheet-up sm:animate-modal-in fixed inset-x-0 bottom-0 z-50 max-h-[92dvh] rounded-t-2xl border border-border bg-surface shadow-2xl no-print sm:top-1/2 sm:right-auto sm:bottom-auto sm:left-1/2 sm:w-[min(100%-1.5rem,28rem)] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-xl",
            className,
          )}
        >
          <div className="flex items-center justify-between border-b border-border px-4 py-3">
            <div>
              <Dialog.Title className="text-sm font-semibold">{title}</Dialog.Title>
              <Dialog.Description className="sr-only">{description}</Dialog.Description>
            </div>
            <Dialog.Close
              aria-label="Close"
              className="inline-flex size-11 items-center justify-center rounded-md text-muted hover:bg-surface-elevated hover:text-foreground sm:size-9"
            >
              <X className="size-4" />
            </Dialog.Close>
          </div>
          <div className={cn("pb-safe max-h-[min(78dvh,40rem)] overflow-y-auto p-4 custom-scroll", bodyClassName)}>
            {children}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
