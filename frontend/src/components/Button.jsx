import { Link } from 'react-router-dom';

export function Button({ type = 'button', to, children, ...props }) {
  if (to) return <Link to={to} {...props}>{children}</Link>;

  return <button type={type} {...props}>{children}</button>;
}
