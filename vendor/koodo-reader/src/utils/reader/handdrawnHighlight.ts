import type {CSSProperties} from 'react';

/** One gentle, asymmetric pen stroke per text fragment, with a pressure taper at the finish. */
export function handdrawnHighlightPreview(color:string,vertical=false):CSSProperties {
 const ink=/^#(?:[0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(color)?color:'#e34a4a';
 // Filled outline gives the final section a pressure taper and a slight upward lift.
 const stroke='M1.2 2.7 C15 2.7 25 1.5 43 2.3 C61 3.1 69 3.5 88 2.4 C107 1.3 112 1.7 132 2.6 C152 3.5 163 3.3 179 2.4 C184 2.1 188 2.3 192 2.7 C188 2.7 185 3.9 179 4.6 C163 5.5 152 5.7 132 4.8 C112 3.9 107 3.5 88 4.6 C69 5.7 61 5.3 43 4.5 C25 3.7 15 4.9 1.2 4.9 C-.4 4.9 -.4 2.7 1.2 2.7 Z';
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${vertical?7:192}" height="${vertical?192:7}" viewBox="0 0 ${vertical?'7 192':'192 7'}" preserveAspectRatio="none"><path d="${stroke}"${vertical?' transform="translate(7 0) rotate(90)"':''} fill="${ink}"/></svg>`;
 return {backgroundImage:`url("data:image/svg+xml,${encodeURIComponent(svg)}")`,backgroundRepeat:'no-repeat',backgroundPosition:vertical?'right':'bottom',backgroundSize:vertical?'7px 100%':'100% 7px',boxDecorationBreak:'clone',WebkitBoxDecorationBreak:'clone'};
}
export function handdrawnHighlightStyle(color:string,pdf=false,vertical=false):string {
 const s=handdrawnHighlightPreview(color,vertical&&!pdf);
 return `background-image: ${s.backgroundImage}; background-repeat: no-repeat; background-position: ${s.backgroundPosition}; background-size: ${s.backgroundSize}; -webkit-box-decoration-break: clone; box-decoration-break: clone;`;
}
