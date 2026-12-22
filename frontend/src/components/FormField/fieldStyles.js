const fieldBase =
  "flex min-h-12 w-full items-center gap-3 rounded-xl border bg-background px-3.5 text-foreground-secondary focus-within:ring-2 focus-within:ring-primary";
const controlBase =
  "min-h-11 w-full min-w-0 text-base text-foreground outline-none placeholder:text-foreground-secondary file:mr-2 file:rounded-md file:bg-background-secondary file:px-2 file:py-1";

export function getFieldStyles({ invalid, controlType })
{
  let borderColor = "border-line";
  if (invalid)
  {
    borderColor = "border-error";
  }

  let control = controlBase;
  if (controlType === "textarea")
  {
    control = `${controlBase} resize-y py-2`;
  }

  return {
    field: `${fieldBase} ${borderColor}`,
    control,
    label: "mb-2 block text-sm leading-tight font-semibold",
  };
}
