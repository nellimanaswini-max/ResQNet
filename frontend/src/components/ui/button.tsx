import type { ComponentProps } from "react";
import { cva } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva("inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground hover:brightness-110 focus-visible:outline-offset-4 disabled:opacity-60");

export function Button({className, ...props}: ComponentProps<"button">) {
  return <button className={cn(buttonVariants(), className)} {...props} />;
}
