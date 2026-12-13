const fieldBase = "flex min-h-12 w-full items-center gap-[.8rem] rounded-[.7rem] border bg-background px-[.9rem] text-foreground-secondary focus-within:border-primary focus-within:ring-[3px] focus-within:ring-line";
const controlBase = "w-full min-w-0 border-0 bg-transparent text-[1rem] text-foreground outline-none placeholder:text-foreground-secondary [&:is(input,select)]:min-h-11.5 [&[type=file]]:py-[.35rem] file:mr-[.55rem] file:rounded-lg file:border file:border-line file:bg-background-secondary file:px-[.6rem] file:py-[.4rem] file:text-foreground";

export function getFieldStyles({ invalid, controlType })
{
  let borderColor = "border-line";
  if (invalid)
    borderColor = "border-error";

  let control = controlBase;
  if (controlType === "textarea")
    control = `${controlBase} block resize-y py-[.65rem] leading-[1.45]`;

  return {
    field: `${fieldBase} ${borderColor}`,
    control,
    label: "mb-2 block text-sm leading-tight font-semibold",
  };
}
