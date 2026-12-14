const fieldBase = "flex min-h-12 w-full items-center gap-3 rounded-xl border bg-background px-3.5 text-foreground-secondary focus-within:border-primary focus-within:ring-3 focus-within:ring-line";
const controlBase = "w-full min-w-0 border-0 bg-transparent text-base text-foreground outline-none placeholder:text-foreground-secondary [&:is(input,select)]:min-h-11.5 [&[type=file]]:py-1.5 file:mr-2 file:rounded-lg file:border file:border-line file:bg-background-secondary file:px-2.5 file:py-1.5 file:text-foreground";

export function getFieldStyles({ invalid, controlType })
{
  let borderColor = "border-line";
  if (invalid)
    borderColor = "border-error";

  let control = controlBase;
  if (controlType === "textarea")
    control = `${controlBase} block resize-y py-2.5 leading-normal`;

  return {
    field: `${fieldBase} ${borderColor}`,
    control,
    label: "mb-2 block text-sm leading-tight font-semibold",
  };
}
