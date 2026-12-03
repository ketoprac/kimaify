import { cn } from '@/lib/utils';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import {
  type ComponentPropsWithoutRef,
  type HTMLAttributes,
  type PointerEvent,
  forwardRef,
  useRef,
  useState,
} from 'react';

const Dialog = DialogPrimitive.Root;
const DialogTrigger = DialogPrimitive.Trigger;
const DialogPortal = DialogPrimitive.Portal;
const DialogClose = DialogPrimitive.Close;

const DialogOverlay = forwardRef<
  HTMLDivElement,
  ComponentPropsWithoutRef<typeof DialogPrimitive.Overlay>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Overlay
    ref={ref}
    className={cn(
      'fixed inset-0 z-50 bg-black/50 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0',
      className
    )}
    {...props}
  />
));
DialogOverlay.displayName = DialogPrimitive.Overlay.displayName ?? 'DialogOverlay';

// Below the `sm` breakpoint the dialog renders as a bottom sheet (drawer);
// from `sm` up it stays a centered modal. Desktop styles are unprefixed so
// consumers can keep overriding them (e.g. `max-w-2xl`); sheet styles use
// `max-sm:` so they always win on phones.
const SHEET_CLASSES =
  'max-sm:inset-x-0 max-sm:bottom-0 max-sm:top-auto max-sm:left-0 max-sm:translate-x-0 max-sm:translate-y-0 ' +
  'max-sm:w-full max-sm:max-w-none max-sm:max-h-[90dvh] max-sm:overflow-y-auto ' +
  'max-sm:rounded-b-none max-sm:rounded-t-2xl max-sm:border-x-0 max-sm:border-b-0 ' +
  'max-sm:px-4 max-sm:pt-7 max-sm:pb-[max(1rem,env(safe-area-inset-bottom))] ' +
  'max-sm:data-[state=open]:zoom-in-100 max-sm:data-[state=closed]:zoom-out-100 ' +
  'max-sm:data-[state=open]:slide-in-from-bottom max-sm:data-[state=closed]:slide-out-to-bottom max-sm:duration-300';

/** Drag distance (px) past which releasing the handle dismisses the sheet. */
const DISMISS_THRESHOLD = 100;

interface DialogContentProps extends ComponentPropsWithoutRef<typeof DialogPrimitive.Content> {
  /** Render as a bottom sheet on mobile. Disable for custom layouts (e.g. side drawers). */
  sheet?: boolean;
}

const DialogContent = forwardRef<HTMLDivElement, DialogContentProps>(
  ({ className, children, sheet = true, style, onCloseAutoFocus, ...props }, ref) => {
    const closeRef = useRef<HTMLButtonElement>(null);
    const startY = useRef<number | null>(null);
    const [dragY, setDragY] = useState(0);
    const [dragging, setDragging] = useState(false);

    const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
      e.currentTarget.setPointerCapture(e.pointerId);
      startY.current = e.clientY;
      setDragging(true);
    };
    const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
      if (startY.current === null) return;
      setDragY(Math.max(0, e.clientY - startY.current));
    };
    const onPointerEnd = () => {
      if (startY.current === null) return;
      startY.current = null;
      setDragging(false);
      // Keep the offset when dismissing so the exit animation continues from where the finger let go.
      if (dragY > DISMISS_THRESHOLD) closeRef.current?.click();
      else setDragY(0);
    };

    return (
      <DialogPortal>
        <DialogOverlay />
        <DialogPrimitive.Content
          ref={ref}
          className={cn(
            'fixed left-[50%] top-[50%] z-50 grid w-full max-w-lg translate-x-[-50%] translate-y-[-50%] gap-4 border bg-background p-6 shadow-lg duration-200 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 rounded-lg',
            sheet && SHEET_CLASSES,
            className
          )}
          style={
            dragY > 0
              ? { ...style, transform: `translateY(${dragY}px)`, transition: dragging ? 'none' : 'transform 200ms ease-out' }
              : style
          }
          onCloseAutoFocus={(e) => {
            setDragY(0);
            onCloseAutoFocus?.(e);
          }}
          {...props}
        >
          {sheet && (
            <div
              aria-hidden
              className="sm:hidden absolute inset-x-0 top-0 flex h-7 cursor-grab touch-none justify-center pt-2.5 active:cursor-grabbing"
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerEnd}
              onPointerCancel={onPointerEnd}
            >
              <div className="h-1.5 w-10 rounded-full bg-muted-foreground opacity-30" />
            </div>
          )}
          {children}
          <DialogPrimitive.Close
            ref={closeRef}
            className="absolute right-4 top-4 rounded-sm opacity-70 transition-opacity hover:opacity-100 focus:outline-none disabled:pointer-events-none"
          >
            <X className="h-4 w-4" />
            <span className="sr-only">Close</span>
          </DialogPrimitive.Close>
        </DialogPrimitive.Content>
      </DialogPortal>
    );
  }
);
DialogContent.displayName = DialogPrimitive.Content.displayName ?? 'DialogContent';

const DialogHeader = ({ className, ...props }: HTMLAttributes<HTMLDivElement>) => (
  <div className={cn('flex flex-col space-y-1.5 text-center sm:text-left', className)} {...props} />
);
DialogHeader.displayName = 'DialogHeader';

const DialogFooter = ({ className, ...props }: HTMLAttributes<HTMLDivElement>) => (
  <div className={cn('flex flex-col-reverse sm:flex-row sm:justify-end sm:space-x-2', className)} {...props} />
);
DialogFooter.displayName = 'DialogFooter';

const DialogTitle = forwardRef<
  HTMLHeadingElement,
  ComponentPropsWithoutRef<typeof DialogPrimitive.Title>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Title
    ref={ref}
    className={cn('text-lg font-semibold leading-none tracking-tight', className)}
    {...props}
  />
));
DialogTitle.displayName = DialogPrimitive.Title.displayName ?? 'DialogTitle';

const DialogDescription = forwardRef<
  HTMLParagraphElement,
  ComponentPropsWithoutRef<typeof DialogPrimitive.Description>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Description
    ref={ref}
    className={cn('text-sm text-muted-foreground', className)}
    {...props}
  />
));
DialogDescription.displayName = DialogPrimitive.Description.displayName ?? 'DialogDescription';

export {
  Dialog,
  DialogPortal,
  DialogOverlay,
  DialogTrigger,
  DialogClose,
  DialogContent,
  DialogHeader,
  DialogFooter,
  DialogTitle,
  DialogDescription,
};
