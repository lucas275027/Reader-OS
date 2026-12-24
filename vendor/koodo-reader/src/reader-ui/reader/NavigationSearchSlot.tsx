import React from 'react';
import {createPortal} from 'react-dom';
/** Navigation owns one top search location; each task retains its own query and commands. */
export const NavigationSearchSlot=React.createContext<HTMLElement|null>(null);
export function NavigationSearchField({children}:{children:React.ReactNode}){
 const target=React.useContext(NavigationSearchSlot);return target?createPortal(children,target):<>{children}</>;
}
