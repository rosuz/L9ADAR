import { getFieldStyles } from "./fieldStyles.js";

export function FormField({
  name,
  label,
  error,
  children,
  Icon,
  required = true,
  Element = "input",
  type,
  autoComplete,
  minLength,
  maxLength,
  min,
  max,
  step,
  rows,
  accept,
  multiple,
  defaultValue,
  value,
  onChange,
  disabled,
})
{
  const invalid = Boolean(error);

  const styles = getFieldStyles({
    invalid,
    controlType: Element,
  });

  let options;
  let accessory;
  if (Element === "select")
    options = children;
  else
    accessory = children;

  return (
    <div className="min-w-0">
      <label
        className={styles.label}
        htmlFor={name}
      >
        {label}
      </label>
      <div className={styles.field}>
        {Icon &&
          <Icon className="size-6 shrink-0" />
        }
        <Element
          type={type}
          autoComplete={autoComplete}
          minLength={minLength}
          maxLength={maxLength}
          min={min}
          max={max}
          step={step}
          rows={rows}
          accept={accept}
          multiple={multiple}
          defaultValue={defaultValue}
          value={value}
          onChange={onChange}
          disabled={disabled}
          className={styles.control}
          id={name}
          name={name}
          required={required}
        >
          {options}
        </Element>
        {accessory}
      </div>
      {invalid &&
        <p className="mt-1.5 text-sm text-error">
          {error}
        </p>
      }
    </div>
  );
}
