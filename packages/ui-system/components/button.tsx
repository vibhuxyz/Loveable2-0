import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import type * as React from "react";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/components/ui/utils";

// Every value here comes off the token scale — `h-9`, `px-4`, `rounded-md`,
// `bg-primary`. That is the whole point: a variant is a decision made once
// and reused, not a set of classes re-guessed per page.
const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground shadow-sm hover:opacity-90",
        secondary: "bg-secondary text-secondary-foreground hover:opacity-90",
        outline:
          "border border-border bg-background hover:bg-accent hover:text-accent-foreground",
        ghost: "hover:bg-accent hover:text-accent-foreground",
        link: "text-primary underline-offset-4 hover:underline",
        chunky:
          "rounded-2xl border-b-4 border-foreground/30 bg-primary font-extrabold tracking-wide text-primary-foreground uppercase hover:brightness-105 active:translate-y-1 active:border-b-0",
        "chunky-outline":
          "rounded-2xl border-2 border-b-4 border-border bg-card font-extrabold tracking-wide text-primary uppercase hover:bg-muted active:translate-y-1 active:border-b-2",
        soft: "rounded-full bg-primary/15 font-semibold text-foreground hover:bg-primary/25",
        muted: "rounded-xl bg-muted font-medium text-foreground hover:bg-muted/70",
        contrast: "rounded-xl bg-foreground text-background hover:opacity-90",
        glass:
          "rounded-xl bg-linear-to-b from-primary/80 to-primary text-primary-foreground shadow-xl ring-4 shadow-primary/40 ring-primary/20 backdrop-blur-sm hover:ring-primary/30 active:scale-98",
        aurora:
          "relative isolate overflow-hidden rounded-full bg-card font-semibold text-foreground shadow-lg before:absolute before:-right-4 before:-bottom-6 before:-z-10 before:h-16 before:w-24 before:rounded-full before:bg-primary/70 before:blur-xl after:absolute after:right-10 after:-top-6 after:-z-10 after:h-14 after:w-20 after:rounded-full after:bg-accent/70 after:blur-xl hover:shadow-xl",
        destructive:
          "bg-destructive text-destructive-foreground shadow-sm hover:opacity-90",
      },
      size: {
        sm: "h-8 px-3 text-xs",
        default: "h-9 px-4",
        lg: "h-10 px-6 text-base",
        xl: "h-12 px-8 text-base",
        icon: "size-9",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);

export interface ButtonProps
  extends React.ComponentProps<"button">, VariantProps<typeof buttonVariants> {
  /** Render the child element instead of a <button> — use it to style a
   *  link without nesting an <a> inside a <button>, which is invalid HTML. */
  asChild?: boolean;
  /** Shows a spinner, disables the button and sets aria-busy. Use it on any
   *  button that triggers a request, so a second click cannot resubmit. */
  isLoading?: boolean;
}

export function Button({
  className,
  variant,
  size,
  asChild = false,
  isLoading = false,
  disabled,
  children,
  ...props
}: ButtonProps) {
  const Comp = asChild ? Slot : "button";
  return (
    <Comp
      data-slot="button"
      className={cn(buttonVariants({ variant, size }), className)}
      disabled={disabled || isLoading}
      aria-busy={isLoading || undefined}
      {...props}
    >
      {asChild ? (
        children
      ) : (
        <>
          {isLoading && <Spinner size="sm" decorative />}
          {children}
        </>
      )}
    </Comp>
  );
}

export { buttonVariants };

export interface OrbButtonProps extends React.ComponentProps<"a"> {
  orb?: React.ReactNode;
}

export function OrbButton({ className, children, orb, ...props }: OrbButtonProps) {
  return (
    <a
      className={cn("group inline-flex items-center gap-2 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring", className)}
      {...props}
    >
      <span className="inline-flex h-12 items-center bg-foreground px-8 text-base font-medium text-background transition-opacity group-hover:opacity-90">
        {children}
      </span>
      <span
        aria-hidden="true"
        className="grid size-12 place-items-center rounded-full bg-primary text-primary-foreground transition-transform duration-200 group-hover:rotate-45 [&_svg]:size-4"
      >
        {orb ?? (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M7 17 17 7M8 7h9v9" />
          </svg>
        )}
      </span>
    </a>
  );
}
