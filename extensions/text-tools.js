/* ConfigKit Text Tools extension — JavaScript and Python Blockly generators. */
(()=>{'use strict';
const B=window.Blockly;if(!B||!window.ConfigKitWorkspace||!window.ConfigKitToolbox)return;
const blocks={
 ckx_text_contains:{init(){this.appendValueInput('TEXT').setCheck('String').appendField('text contains');this.appendValueInput('FIND').setCheck('String').appendField('this');this.setInputsInline(true);this.setOutput(true,'Boolean');this.setColour(160)}},
 ckx_text_starts:{init(){this.appendValueInput('TEXT').setCheck('String').appendField('text starts with');this.appendValueInput('PREFIX').setCheck('String');this.setInputsInline(true);this.setOutput(true,'Boolean');this.setColour(160)}},
 ckx_text_ends:{init(){this.appendValueInput('TEXT').setCheck('String').appendField('text ends with');this.appendValueInput('SUFFIX').setCheck('String');this.setInputsInline(true);this.setOutput(true,'Boolean');this.setColour(160)}},
 ckx_text_replace:{init(){this.appendValueInput('TEXT').setCheck('String').appendField('replace in text');this.appendValueInput('FIND').setCheck('String').appendField('find');this.appendValueInput('WITH').setCheck('String').appendField('replace with');this.setInputsInline(true);this.setOutput(true,'String');this.setColour(160)}},
 ckx_text_lines:{init(){this.appendValueInput('TEXT').setCheck('String').appendField('split text into lines');this.setInputsInline(true);this.setOutput(true,'Array');this.setColour(160)}},
 ckx_text_join_lines:{init(){this.appendValueInput('LIST').setCheck('Array').appendField('join lines with newline');this.setInputsInline(true);this.setOutput(true,'String');this.setColour(160)}}
};
Object.entries(blocks).forEach(([type,definition])=>{if(!B.Blocks[type])B.Blocks[type]=definition});
const j=B.JavaScript,p=B.Python;
const val=(g,b,n,check)=>g.valueToCode(b,n,g.ORDER_NONE)||(check==='Array'?'[]':"''");
j.forBlock.ckx_text_contains=(b,g)=>['String(',val(g,b,'TEXT'),').includes(String(',val(g,b,'FIND'),'))',g.ORDER_FUNCTION_CALL];
j.forBlock.ckx_text_starts=(b,g)=>['String(',val(g,b,'TEXT'),').startsWith(String(',val(g,b,'PREFIX'),'))',g.ORDER_FUNCTION_CALL];
j.forBlock.ckx_text_ends=(b,g)=>['String(',val(g,b,'TEXT'),').endsWith(String(',val(g,b,'SUFFIX'),'))',g.ORDER_FUNCTION_CALL];
j.forBlock.ckx_text_replace=(b,g)=>['String(',val(g,b,'TEXT'),').split(String(',val(g,b,'FIND'),')).join(String(',val(g,b,'WITH'),'))',g.ORDER_FUNCTION_CALL];
j.forBlock.ckx_text_lines=(b,g)=>['String(',val(g,b,'TEXT'),').split(/\\r?\\n/)',g.ORDER_FUNCTION_CALL];
j.forBlock.ckx_text_join_lines=(b,g)=>[val(g,b,'LIST','Array'),'.map(String).join("\\n")',g.ORDER_FUNCTION_CALL];
const q=(g,s)=>g.quote_(s);
p.forBlock.ckx_text_contains=(b,g)=>['(str(',val(g,b,'FIND'),') in str(',val(g,b,'TEXT'),'))',g.ORDER_FUNCTION_CALL];
p.forBlock.ckx_text_starts=(b,g)=>['str(',val(g,b,'TEXT'),').startswith(str(',val(g,b,'PREFIX'),'))',g.ORDER_FUNCTION_CALL];
p.forBlock.ckx_text_ends=(b,g)=>['str(',val(g,b,'TEXT'),').endswith(str(',val(g,b,'SUFFIX'),'))',g.ORDER_FUNCTION_CALL];
p.forBlock.ckx_text_replace=(b,g)=>['str(',val(g,b,'TEXT'),').replace(str(',val(g,b,'FIND'),'), str(',val(g,b,'WITH'),'))',g.ORDER_FUNCTION_CALL];
p.forBlock.ckx_text_lines=(b,g)=>['str(',val(g,b,'TEXT'),').splitlines()',g.ORDER_FUNCTION_CALL];
p.forBlock.ckx_text_join_lines=(b,g)=>["'\\n'.join(str(x) for x in ",val(g,b,'LIST','Array'),')',g.ORDER_FUNCTION_CALL];
const category={kind:'category',name:'Text Tools',categorystyle:'text_category',contents:Object.keys(blocks).map(type=>({kind:'block',type}))};
const toolbox=window.ConfigKitToolbox;
if(!toolbox.contents.some(item=>item.name==='Text Tools')){toolbox.contents.push({kind:'sep'},category);window.ConfigKitWorkspace.updateToolbox(toolbox)}
window.ConfigKitTextTools={version:1,blocks:Object.keys(blocks)};
})();