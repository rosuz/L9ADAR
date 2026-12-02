export function Button({ className, type = 'button', href, children }) {
  if (href) {
    return <a className={className} href={href}>{children}</a>;
  }

  return (
    <button className={className} type={type}>
      {children}
    </button>
  );
}
