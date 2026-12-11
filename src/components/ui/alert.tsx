import * as React from "react";

type AlertProps = React.HTMLAttributes<HTMLDivElement> & {
  variant?: "default" | "destructive";
};

export function Alert({ className = "", variant = "default", ...props }: AlertProps) {
  const base = "relative w-full rounded-lg border px-4 py-3 text-sm";
  const styles =
    variant === "destructive"
      ? "border-red-300 bg-red-50 text-red-800 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300"
      : "border-border bg-background text-foreground";
  return <div role="alert" className={`${base} ${styles} ${className}`} {...props} />;
}

export function AlertTitle({ className = "", ...props }: React.HTMLAttributes<HTMLHeadingElement>) {
  return <h5 className={`mb-1 font-medium leading-none tracking-tight ${className}`} {...props} />;
}

export function AlertDescription({ className = "", ...props }: React.HTMLAttributes<HTMLParagraphElement>) {
  return <div className={`text-sm [&_p]:leading-relaxed ${className}`} {...props} />;
}
