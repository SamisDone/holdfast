import type { ComponentProps } from "react";

const LOOKS = {
  primary: "bg-accent text-page not-disabled:hover:bg-accent-strong",
  secondary: "border border-field not-disabled:hover:border-ink",
};

const SHAPE =
  "h-11 rounded px-4 font-semibold transition duration-100 not-disabled:active:scale-96 disabled:opacity-60";

type Look = { look?: keyof typeof LOOKS };

export function Button({
  look = "primary",
  className = "",
  ...props
}: ComponentProps<"button"> & Look) {
  return <button className={`${SHAPE} ${LOOKS[look]} ${className}`} {...props} />;
}

/** A link that looks like a button, for downloads and other plain addresses. */
export function ButtonLink({
  look = "primary",
  className = "",
  ...props
}: ComponentProps<"a"> & Look) {
  return (
    <a className={`inline-flex items-center ${SHAPE} ${LOOKS[look]} ${className}`} {...props} />
  );
}
