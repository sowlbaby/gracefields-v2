import { createContext, useContext } from 'react';

/** True inside the member portal: screens use their phone layout whatever the window width. */
export const CompactContext = createContext(false);
export const useCompact = () => useContext(CompactContext);
