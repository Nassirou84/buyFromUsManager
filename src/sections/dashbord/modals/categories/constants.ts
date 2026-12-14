// Accepts a full Iconify id ("mdi:home") or a bare Material name ("shopping_bag").

export const toIconifyName = (name: string) =>
  name.includes(':') ? name : `material-symbols:${name.replace(/_/g, '-')}`;

// One family (Phosphor, regular weight) so every choice is an outlined icon of the same style.
export const AVAILABLE_ICONS = [
  'ph:devices',
  'ph:laptop',
  'ph:device-tablet',
  'ph:game-controller',
  'ph:car',
  'ph:sunglasses',
  'ph:sparkle',
  // Men fashion
  'ph:gender-male',
  'ph:t-shirt',
  'ph:sneaker',
  // Women fashion
  'ph:gender-female',
  'ph:dress',
  'ph:high-heel',
  // Kids and baby
  'ph:baby',
  'ph:baby-carriage',
  'ph:puzzle-piece',
];
