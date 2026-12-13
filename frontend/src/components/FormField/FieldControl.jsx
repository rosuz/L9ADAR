export function FieldControl({
  element,
  icon: FieldIcon,
  showLabel,
  className,
  controlProps,
  children,
})
{
  const Control = element;
  let options;
  let accessory;
  if (Control === "select")
    options = children;
  else
    accessory = children;

  let control = (
    <>
      {FieldIcon && (
        <FieldIcon className="size-6 shrink-0 stroke-[1.8]" aria-hidden="true" />
      )}
      <Control {...controlProps}>{options}</Control>
    </>
  );

  if (!showLabel)
  {
    control = (
      <label className="contents" htmlFor={controlProps.id}>
        {control}
      </label>
    );
  }

  return (
    <div className={className}>
      {control}
      {accessory}
    </div>
  );
}
