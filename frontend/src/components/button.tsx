import type { ComponentProps } from "react";

const LOOKS = {
  primary: "bg-accent text-page enabled:hover:bg-accent-strong",
  secondary: "border border-field enabled:hover:border-ink",
};

type Props = ComponentProps<"button"> & { look?: keyof typeof LOOKS };

export function Button({ look = "primary", className = "", ...props }: Props) {
  return (
    <button
      className={`h-11 rounded px-4 font-medium transition duration-100 enabled:active:scale-96 disabled:opacity-60 ${LOOKS[look]} ${className}`}
      {...props}
    />
  );
}
