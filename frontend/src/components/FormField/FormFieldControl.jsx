export function FormFieldControl({ fieldProps, errorId }) {
  const {
    label,
    name,
    showLabel = false,
    compact = false,
    error,
    children,
    required = true,
    as: Control = "input",
    "aria-describedby": describedBy,
    "aria-label": ariaLabel,
    type,
    value,
    onChange,
    autoComplete,
    minLength,
    min,
    step,
    rows,
    accept,
  } = fieldProps;

  let placeholderColor = "placeholder:text-[#8c9690]";
  if (showLabel && !compact) {
    placeholderColor = "placeholder:text-[#5c6861]";
  }

  let controlSize;
  let textareaPadding;
  if (compact) {
    controlSize = "[&:is(input,select)]:min-h-11.5 [&[type=file]]:py-[.35rem] file:mr-[.55rem] file:rounded-lg file:border file:border-[#b9cbbd] file:bg-[#f8faf6] file:px-[.6rem] file:py-[.4rem] file:text-[#244b3c]";
    textareaPadding = "py-[.65rem]";
  } else {
    controlSize = "[&:is(select)]:min-h-13.5";
    textareaPadding = "py-3";
  }

  let textareaStyles = "";
  if (Control === "textarea") {
    textareaStyles = `block resize-y leading-[1.45] ${textareaPadding}`;
  }

  let placeholder;
  if (!showLabel) {
    placeholder = label;
  }

  let invalid;
  if (error) {
    invalid = true;
  }

  let options;
  if (Control === "select") {
    options = children;
  }

  return (
    <Control
      className={`w-full min-w-0 border-0 bg-transparent text-[1rem] text-[#18211c] outline-none ${placeholderColor} ${controlSize} ${textareaStyles}`}
      id={name}
      name={name}
      placeholder={placeholder}
      aria-label={ariaLabel ?? placeholder}
      aria-invalid={invalid}
      aria-describedby={
        [describedBy, errorId].filter(Boolean).join(" ") || undefined
      }
      type={type}
      value={value}
      onChange={onChange}
      autoComplete={autoComplete}
      minLength={minLength}
      min={min}
      step={step}
      rows={rows}
      accept={accept}
      required={required}
    >
      {options}
    </Control>
  );
}
