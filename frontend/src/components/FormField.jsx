export function FormField({ icon: FieldIcon, label, name, showLabel = false, error, children, required = true, as: Control = 'input', 'aria-describedby': describedBy, ...inputProps }) {
  const errorId = error ? `${name}-error` : undefined;
  const input = (
    <>
      {/* L-icone l-ikhtiyariya 9bel l-champ. */}
      {FieldIcon && <FieldIcon aria-hidden="true" />}
      {/* Champ li kaybdel 3la 7sab as, b7al input wla select. */}
      <Control
        id={name}
        name={name}
        placeholder={showLabel ? undefined : label}
        aria-label={showLabel ? undefined : label}
        aria-invalid={error ? true : undefined}
        aria-describedby={[describedBy, errorId].filter(Boolean).join(' ') || undefined}
        {...inputProps}
        required={required}
      >{Control === 'select' ? children : undefined}</Control>
    </>
  );

  const field = (
    <div className={error ? 'field field-invalid' : 'field'}>
      {showLabel ? input : <label htmlFor={name}>{input}</label>}
      {Control !== 'select' && children}
    </div>
  );

  if (showLabel) {
    return (
      <div className="labeled-field">
        <label className="field-label" htmlFor={name}>{label}</label>
        {field}
        {/* Message li kayban t7t l-champ ila kayn erreur. */}
        {error && <p className="field-error" id={errorId} role="alert">{error}</p>}
      </div>
    );
  }

  return field;
}
