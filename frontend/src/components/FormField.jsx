export function FormField({ icon: FieldIcon, label, name, showLabel = false, error, children, ...inputProps }) {
  const errorId = error ? `${name}-error` : undefined;
  const input = (
    <>
      {FieldIcon && <FieldIcon aria-hidden="true" />}
      <input
        id={name}
        name={name}
        placeholder={showLabel ? undefined : label}
        aria-label={showLabel ? undefined : label}
        aria-invalid={error ? true : undefined}
        aria-describedby={errorId}
        {...inputProps}
        required
      />
    </>
  );

  const field = (
    <div className={error ? 'field field-invalid' : 'field'}>
      {showLabel ? input : <label htmlFor={name}>{input}</label>}
      {children}
    </div>
  );

  if (showLabel) {
    return (
      <div className="labeled-field">
        <label className="field-label" htmlFor={name}>{label}</label>
        {field}
        {error && <p className="field-error" id={errorId} role="alert">{error}</p>}
      </div>
    );
  }

  return field;
}
