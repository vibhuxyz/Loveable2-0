import type { ReactNode } from "react";

interface ActionElementProps {
  readonly href?: string;
  readonly onClick?: () => void;
  readonly isDisabled?: boolean;
  readonly className: string;
  readonly children: ReactNode;
}

export function ActionElement({ href, onClick, isDisabled, className, children }: ActionElementProps) {
  if (href) {
    return (
      <a href={href} className={className}>
        {children}
      </a>
    );
  }
  return (
    <button type="button" onClick={onClick} disabled={isDisabled} className={className}>
      {children}
    </button>
  );
}
