import { Button } from './Button.jsx';
import '../styles/HousingOption.css';

export function HousingOption({ icon: Icon, title, description, action, ...props }) {
  const Title = props.href ? 'h3' : 'span';

  return (
    <Button className="housing-option" {...props}>
      {/* Icone w texte dyal carte logement. */}
      <span className="housing-option-icon"><Icon aria-hidden="true" /></span>
      <Title className="housing-option-title">{title}</Title>
      <span className="housing-option-description">{description}</span>
      {/* Texte dyal action ila l-page 3tato, b7al Get started. */}
      {action && <span className="housing-option-action">{action}</span>}
    </Button>
  );
}
