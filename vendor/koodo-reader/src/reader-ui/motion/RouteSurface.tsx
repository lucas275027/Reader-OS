import React from 'react';
import {useLocation} from 'react-router-dom';
import {useSurfaceMotion} from './useSurfaceMotion';
export function RouteSurface({children}:{children:React.ReactNode}) {
 const {pathname}=useLocation();
 // Library subviews animate their own content; reading navigation keeps the same engine owner.
 const key=pathname.startsWith('/manager')?'/manager':pathname;
 const ref=useSurfaceMotion(key,true);
 return <div ref={ref} style={{height:'100%',minHeight:0}} data-reader-route-surface="">{children}</div>;
}
