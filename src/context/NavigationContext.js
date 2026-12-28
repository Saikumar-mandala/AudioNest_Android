import React, { createContext, useContext } from 'react';

export const NavigationRefContext = createContext(null);
export const useNavRef = () => useContext(NavigationRefContext);
