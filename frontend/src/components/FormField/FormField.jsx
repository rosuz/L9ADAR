import { FormFieldControl } from "./FormFieldControl.jsx";

export function FormField(props) {
  const {
    icon: FieldIcon,
    label,
    name,
    showLabel = false,
    compact = false,
    error,
    children,
    as = "input",
  } = props;

  let errorId;
  let borderColor = "border-[#d4ded7]";
  if (error) {
    errorId = `${name}-error`;
    borderColor = "border-[#a12f2a]";
  }

  let fieldSize = "min-h-14 rounded-[.8rem]";
  let labelSize = "";
  if (compact) {
    fieldSize = "min-h-12 rounded-[.7rem]";
    labelSize = "text-[.875rem] leading-tight";
  }

  let fieldSpacing = "";
  if (!showLabel && !compact) {
    fieldSpacing = "mb-4";
  }

  const input = (
    <>
      {FieldIcon && (
        <FieldIcon
          className="size-6 shrink-0 stroke-[1.8]"
          aria-hidden="true"
        />
      )}
      <FormFieldControl fieldProps={props} errorId={errorId} />
    </>
  );

  let fieldInput = input;
  if (!showLabel) {
    fieldInput = (
      <label className="contents" htmlFor={name}>
        {input}
      </label>
    );
  }

  const field = (
    <div
      className={`flex w-full items-center gap-[.8rem] border bg-white px-[.9rem] text-[#4f5b54] focus-within:border-[#397158] focus-within:ring-[3px] focus-within:ring-[#397158]/12 ${borderColor} ${fieldSize} ${fieldSpacing}`}
    >
      {fieldInput}
      {as !== "select" && children}
    </div>
  );

  if (showLabel) {
    return (
      <div>
        <label
          className={`mb-2 block font-semibold ${labelSize}`}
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
