/** Composite controls own these keys. Keep them from bubbling into document page-turn handlers. */
export function isTaskNavigationKey(event:{key:string;ctrlKey?:boolean;altKey?:boolean;metaKey?:boolean}):boolean {
 return !event.ctrlKey&&!event.altKey&&!event.metaKey&&['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End','PageUp','PageDown',' ','Enter'].includes(event.key);
}
