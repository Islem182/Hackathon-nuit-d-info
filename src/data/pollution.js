export const POLLUTION_TYPES = [
  { id: 'plastic', label: 'Plastic waste', icon: '🧴' },
  { id: 'oil', label: 'Oil / hydrocarbons', icon: '🛢️' },
  { id: 'chemical', label: 'Chemical pollution', icon: '⚗️' },
  { id: 'sewage', label: 'Sewage / wastewater', icon: '🚱' },
  { id: 'foam', label: 'Unusual foam / discoloration', icon: '🫧' },
  { id: 'algae', label: 'Algal bloom', icon: '🌿' },
  { id: 'fishing', label: 'Fishing gear / nets', icon: '🎣' },
  { id: 'microplastic', label: 'Microplastics / pellets', icon: '🔹' },
  { id: 'other', label: 'Other', icon: '❔' },
];

export const SEVERITY = [
  { value: 1, label: 'Low', hint: 'A few items, localised' },
  { value: 2, label: 'Moderate', hint: 'Noticeable, spread over an area' },
  { value: 3, label: 'High', hint: 'Heavy, health risk for water users' },
];

export const typeLabel = (id) => POLLUTION_TYPES.find((t) => t.id === id)?.label ?? id;

/** Community reports within `radiusKm` of a spot. */
export const REPORT_RADIUS_KM = 5;
