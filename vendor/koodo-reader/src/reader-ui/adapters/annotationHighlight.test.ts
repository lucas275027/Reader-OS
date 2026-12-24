import {normalizeAnnotationHighlight} from './annotationHighlight';
declare const it:any,expect:any;
it('retains a valid serialized style and normalizes legacy bare custom hex for display',()=>{expect(normalizeAnnotationHighlight('#f6c9c4',{styleType:'#f6c9c4',color:undefined},['background','underline'],'#FEF3CD')).toEqual({styleType:'background',color:'#f6c9c4'});expect(normalizeAnnotationHighlight('underline-#123456',{styleType:'underline',color:'#123456'},['background','underline'],'#FEF3CD')).toEqual({styleType:'underline',color:'#123456'})});
