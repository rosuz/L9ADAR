const fieldBase = "flex w-full items-center gap-[.8rem] border bg-background px-[.9rem] text-foreground-secondary focus-within:border-primary focus-within:ring-[3px] focus-within:ring-line";
const controlBase = "w-full min-w-0 border-0 bg-transparent text-[1rem] text-foreground outline-none placeholder:text-foreground-secondary";
const compactControl = "[&:is(input,select)]:min-h-11.5 [&[type=file]]:py-[.35rem] file:mr-[.55rem] file:rounded-lg file:border file:border-line file:bg-background-secondary file:px-[.6rem] file:py-[.4rem] file:text-foreground";

export function getFieldStyles({ compact, showLabel, invalid, controlType })
{
  let borderColor = "border-line";
  if (invalid)
    borderColor = "border-error";

  let fieldSize = "min-h-14 rounded-[.8rem]";
  let fieldSpacing = "";
  let labelSize = "";
  let controlSize = "[&:is(select)]:min-h-13.5";
  let textareaPadding = "py-3";
  if (compact)
  {
    fieldSize = "min-h-12 rounded-[.7rem]";
    labelSize = "text-[.875rem] leading-tight";
    controlSize = compactControl;
    textareaPadding = "py-[.65rem]";
  }
  else if (!showLabel)
    fieldSpacing = "mb-4";

  let textareaStyles = "";
  if (controlType === "textarea")
    textareaStyles = `block resize-y leading-[1.45] ${textareaPadding}`;

  return {
    field: `${fieldBase} ${borderColor} ${fieldSize} ${fieldSpacing}`,
    control: `${controlBase} ${controlSize} ${textareaStyles}`,
    label: `mb-2 block font-semibold ${labelSize}`,
  };
}
