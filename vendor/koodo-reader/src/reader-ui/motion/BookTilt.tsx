import React from 'react';
import Tilt from 'react-parallax-tilt';
import {useCoverMotionPreference} from './coverMotionPreference';

const pointerQuery = '(hover: hover) and (pointer: fine)';
const motionQuery = '(prefers-reduced-motion: no-preference)';
const TiltAllowed = React.createContext({tilt:false,motion:false});
/** One media listener for the library, never React state updates on pointer movement. */
export function BookTiltProvider({children}: {children: React.ReactNode}) {
 const preference=useCoverMotionPreference();
 const [capabilities,setCapabilities]=React.useState(()=>({pointer:window.matchMedia?.(pointerQuery).matches ?? false,motion:window.matchMedia?.(motionQuery).matches ?? false}));
 React.useEffect(()=>{
  const pointer=window.matchMedia?.(pointerQuery), motion=window.matchMedia?.(motionQuery);
  if(!pointer || !motion)return;
  const update=()=>setCapabilities({pointer:pointer.matches,motion:motion.matches});
  update();pointer.addEventListener?.('change',update);motion.addEventListener?.('change',update);
  return ()=>{pointer.removeEventListener?.('change',update);motion.removeEventListener?.('change',update);};
 },[]);
 const motion=preference!=='off' && (preference==='on' || capabilities.motion);
 return <TiltAllowed.Provider value={{tilt:capabilities.pointer&&motion,motion}}>{children}</TiltAllowed.Provider>;
}
export function BookTilt({enabled,children}: {enabled:boolean;children:React.ReactNode}) {
 const allowed=React.useContext(TiltAllowed);
 if(!enabled)return <div className="reader-cover-static">{children}</div>;
 const face=<div className="reader-cover-face">{children}</div>;
 if(!allowed.tilt)return <div className="reader-cover-static" data-reader-cover-motion={allowed.motion?'on':'off'}>{face}</div>;
 return <Tilt className="reader-cover-tilt" tiltEnable={false}
  perspective={1600} scale={1.018} transitionSpeed={180} transitionEasing="cubic-bezier(.16,1,.3,1)"
  glareEnable={false}
  trackOnWindow={false} gyroscope={false}>{face}</Tilt>;
}
