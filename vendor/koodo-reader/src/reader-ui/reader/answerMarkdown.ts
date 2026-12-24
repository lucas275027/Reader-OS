import DOMPurify from 'dompurify';
import {Marked} from 'marked';
// Some stored answers contain a space before a label's closing **. An inline
// tokenizer repairs only these short labels; fenced/inline code stays literal.
const parser=new Marked({extensions:[{
 name:'spacedStrongLabel',level:'inline',
 start(source){return source.indexOf('**');},
 tokenizer(source){
  const match=/^\*\*([^*\n]{1,24}[:：])[ \t]+\*\*(?=\S)/.exec(source);
  if(match)return {type:'strong',raw:match[0],text:match[1],tokens:this.lexer.inlineTokens(match[1])};
 }
}]});
export function answerMarkdown(content:string):string {
 return DOMPurify.sanitize(String(parser.parse(content,{async:false})));
}
