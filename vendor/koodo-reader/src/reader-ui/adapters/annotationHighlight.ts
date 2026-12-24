/** Normalize only the editing display; untouched legacy records keep their stored color. */
export function normalizeAnnotationHighlight(stored:string,parsed:{styleType:string;color?:string},styles:string[],fallback:string){
 if(styles.includes(parsed.styleType)&&parsed.color)return {styleType:parsed.styleType,color:parsed.color};
 return {styleType:styles.includes('background')?'background':styles[0],color:/^#[0-9a-f]{3,8}$/i.test(stored)?stored:fallback};
}
