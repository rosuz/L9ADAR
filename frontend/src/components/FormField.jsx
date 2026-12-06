export function FormField({
  icon: FieldIcon,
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
}) {
  const errorId = error ? `${name}-error` : undefined;
  const placeholder =
    showLabel && !compact
      ? "placeholder:text-[#5c6861]"
      : "placeholder:text-[#8c9690]";
  const controlSize = compact
    ? "[&:is(input,select)]:min-h-11.5 [&[type=file]]:py-[.35rem] file:mr-[.55rem] file:rounded-lg file:border file:border-[#b9cbbd] file:bg-[#f8faf6] file:px-[.6rem] file:py-[.4rem] file:text-[#244b3c]"
    : "[&:is(select)]:min-h-13.5";
  const textarea =
    Control === "textarea"
      ? `block resize-y leading-[1.45] ${compact ? "py-[.65rem]" : "py-3"}`
      : "";
  const input = (
    <>
      {FieldIcon && (
        <FieldIcon
          className="size-6 shrink-0 stroke-[1.8]"
          aria-hidden="true"
        />
      )}
      <Control
        className={`w-full min-w-0 border-0 bg-transparent text-[1rem] text-[#18211c] outline-none ${placeholder} ${controlSize} ${textarea}`}
        id={name}
        name={name}
        placeholder={showLabel ? undefined : label}
        aria-label={ariaLabel ?? (showLabel ? undefined : label)}
        aria-invalid={error ? true : undefined}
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
        {Control === "select" ? children : undefined}
      </Control>
    </>
  );

  const field = (
    <div
      className={`flex w-full items-center gap-[.8rem] border bg-white px-[.9rem] text-[#4f5b54] focus-within:border-[#397158] focus-within:ring-[3px] focus-within:ring-[#397158]/12 ${error ? "border-[#a12f2a]" : "border-[#d4ded7]"} ${compact ? "min-h-12 rounded-[.7rem]" : "min-h-14 rounded-[.8rem]"} ${!showLabel && !compact ? "mb-4" : ""}`}
    >
      {showLabel ? (
        input
      ) : (
        <label className="contents" htmlFor={name}>
          {input}
        </label>
      )}
      {Control !== "select" && children}
    </div>
  );

  if (showLabel) {
    return (
      <div>
        <label
          className={`mb-2 block font-semibold ${compact ? "text-[.875rem] leading-tight" : ""}`}
          htmlFor={name}
        >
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

  return field;
}
