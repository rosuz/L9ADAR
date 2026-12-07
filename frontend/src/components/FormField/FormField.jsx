export function FormField({
  as: Control = "input",
  icon: FieldIcon,
  label,
  name,
  showLabel = false,
  compact = false,
  error,
  children,
  required = true,
  "aria-describedby": describedBy,
  "aria-label": ariaLabel,
  ...controlProps
})
{
  let errorId;
  let invalid;
  let borderColor = "border-[#d4ded7]";
  if (error)
  {
    errorId = `${name}-error`;
    invalid = true;
    borderColor = "border-[#a12f2a]";
  }
  const descriptionIds = [describedBy, errorId].filter(Boolean).join(" ");

  let placeholder;
  if (!showLabel)
    placeholder = label;

  let fieldSize = "min-h-14 rounded-[.8rem]";
  let fieldSpacing = "";
  let labelSize = "";
  let placeholderColor = "placeholder:text-[#8c9690]";
  let controlSize = "[&:is(select)]:min-h-13.5";
  let textareaPadding = "py-3";
  if (compact)
  {
    fieldSize = "min-h-12 rounded-[.7rem]";
    labelSize = "text-[.875rem] leading-tight";
    controlSize = "[&:is(input,select)]:min-h-11.5 [&[type=file]]:py-[.35rem] file:mr-[.55rem] file:rounded-lg file:border file:border-[#b9cbbd] file:bg-[#f8faf6] file:px-[.6rem] file:py-[.4rem] file:text-[#244b3c]";
    textareaPadding = "py-[.65rem]";
  }
  else if (showLabel)
    placeholderColor = "placeholder:text-[#5c6861]";
  else
    fieldSpacing = "mb-4";

  let textareaStyles = "";
  if (Control === "textarea")
    textareaStyles = `block resize-y leading-[1.45] ${textareaPadding}`;

  let options;
  let accessory;
  if (Control === "select")
    options = children;
  else
    accessory = children;

  const control = (
    <>
      {FieldIcon && (
        <FieldIcon className="size-6 shrink-0 stroke-[1.8]" aria-hidden="true" />
      )}
      <Control
        {...controlProps}
        className={`w-full min-w-0 border-0 bg-transparent text-[1rem] text-[#18211c] outline-none ${placeholderColor} ${controlSize} ${textareaStyles}`}
        id={name}
        name={name}
        placeholder={placeholder}
        aria-label={ariaLabel ?? placeholder}
        aria-invalid={invalid}
        aria-describedby={descriptionIds || undefined}
        required={required}
      >
        {options}
      </Control>
    </>
  );

  let labeledControl = control;
  if (!showLabel)
  {
    labeledControl = (
      <label className="contents" htmlFor={name}>
        {control}
      </label>
    );
  }

  const field = (
    <div
      className={`flex w-full items-center gap-[.8rem] border bg-white px-[.9rem] text-[#4f5b54] focus-within:border-[#397158] focus-within:ring-[3px] focus-within:ring-[#397158]/12 ${borderColor} ${fieldSize} ${fieldSpacing}`}
    >
      {labeledControl}
      {accessory}
    </div>
  );

  if (!showLabel)
    return field;

  return (
    <div>
      <label className={`mb-2 block font-semibold ${labelSize}`} htmlFor={name}>
        {label}
      </label>
      {field}
      {error && (
        <p
          className="mt-[.4rem] text-[.9rem] text-[#a12f2a]"
          id={errorId}
          role="alert"
        >
          {error}
        </p>
      )}
    </div>
  );
}
