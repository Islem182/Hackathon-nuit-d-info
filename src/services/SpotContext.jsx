import { createContext, useContext, useMemo, useState } from 'react';
import { SURF_SPOTS, getSpotById } from '../data/spots';

const SpotContext = createContext(null);

export function SpotProvider({ children }) {
  const [spotId, setSpotId] = useState(SURF_SPOTS[0].id);
  const value = useMemo(() => ({ spot: getSpotById(spotId) || SURF_SPOTS[0], spotId, setSpotId }), [spotId]);
  return <SpotContext.Provider value={value}>{children}</SpotContext.Provider>;
}

export const useSelectedSpot = () => useContext(SpotContext);
