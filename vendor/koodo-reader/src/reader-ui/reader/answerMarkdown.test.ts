import {answerMarkdown} from './answerMarkdown';
declare const it:any,expect:any;
it('renders legacy spaced bold labels while preserving code and removing unsafe HTML',()=>{
 const html=answerMarkdown('**直接回答： **具体回答。\n\n`**示例： **原样`\n\n```text\n**代码： **原样\n```\n\n<img src="x" onerror="bad()"><a href="javascript:bad()">链接</a>');
 expect(html).toContain('<strong>直接回答：</strong>具体回答。');
 expect(html).toContain('<code>**示例： **原样</code>');
 expect(html).toContain('**代码： **原样');
 expect(html).not.toContain('onerror');expect(html).not.toContain('javascript:');
});
