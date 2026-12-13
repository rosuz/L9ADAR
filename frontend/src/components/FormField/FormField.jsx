import { FieldControl } from "./FieldControl.jsx";
import { getFieldStyles } from "./fieldStyles.js";

export function FormField({
  element = "input",
  icon,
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
  if (error)
  {
    errorId = `${name}-error`;
    invalid = true;
  }
  const descriptionIds = [describedBy, errorId].filter(Boolean).join(" ");

  let placeholder;
  if (!showLabel)
    placeholder = label;

  const styles = getFieldStyles({
    compact,
    showLabel,
    invalid,
    controlType: element,
  });
  const field = (
    <FieldControl
      element={element}
      icon={icon}
      showLabel={showLabel}
      className={styles.field}
      controlProps={{
        ...controlProps,
        className: styles.control,
        id: name,
        name,
        placeholder,
        "aria-label": ariaLabel ?? placeholder,
        "aria-invalid": invalid,
        "aria-describedby": descriptionIds || undefined,
        required,
      }}
    >
      {children}
    </FieldControl>
  );

  if (!showLabel)
    return field;

  return (
    <div>
      <label className={styles.label} htmlFor={name}>
        {label}
      </label>
      {field}
      {error && (
        <p
          className="mt-[.4rem] text-[.9rem] text-error"
          id={errorId}
          role="alert"
        >
          {error}
        </p>
      )}
    </div>
  );
}
