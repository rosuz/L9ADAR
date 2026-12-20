export function Button({ type = "button", className, onClick, disabled, children })
{
  return (
    <button 
      type={type} 
      className={className} 
      onClick={onClick} 
      disabled={disabled}>
      {children}
    </button>
  );
}
