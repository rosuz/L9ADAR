export function Button({ className, type = 'button', href, children, ...props }) {
  // Ila kayn href, Button kaywlli lien.
  if (href) {
    return <a className={className} href={href} {...props}>{children}</a>;
  }

  return (
    <button className={className} type={type} {...props}>
      {/* Texte wla icone li kayban f bouton. */}
      {children}
    </button>
  );
}
