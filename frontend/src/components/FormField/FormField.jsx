import { getFieldStyles } from "./fieldStyles.js";

export function FormField({
  name,
  label,
  error,
  children,
  icon: FieldIcon,
  required = true,
  element: Control = "input",
  ...controlProps
})
{
  const invalid = Boolean(error);

  const styles = getFieldStyles({
    invalid,
    controlType: Control,
  });

  let options;
  let accessory;
  if (Control === "select")
    options = children;
  else
    accessory = children;

  let renderedIcon = FieldIcon;
  if (FieldIcon)
    renderedIcon = <FieldIcon className="size-6 shrink-0" />;

  return (
    <div className="min-w-0">
      <label className={styles.label} htmlFor={name}>
        {label}
      </label>
      <div className={styles.field}>
        {renderedIcon}
        <Control
          {...controlProps}
          className={styles.control}
          id={name}
          name={name}
          required={required}
        >
          {options}
        </Control>
        {accessory}
      </div>
      {invalid && (
        <p
          className="mt-1.5 text-sm text-error"
          role="alert"
        >
          {error}
        </p>
      )}
    </div>
  );
}
