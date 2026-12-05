import {ui,partLabel,isEnglish} from "./ui-language.js";
import {understandPartQuery,suggestPartQueries} from "./supabase/functions/live-web-search/part-search.mjs?v=66";
const node=(tag,className,text)=>{const el=document.createElement(tag);if(className)el.className=className;if(text!==undefined)el.textContent=text;return el;};
function chooseButton(item,onChoose,compact){
 const button=node("button","smart-search-choice");button.type="button";
 button.append(node("strong","",partLabel(item.label)));
 if(!compact&&!isEnglish()&&item.description)button.append(node("span","",item.description));
 button.onclick=()=>onChoose(item);return button;
}
export function renderQueryUnderstanding(container,result,onChoose,{onLiteral,compact=false}={}){
 container.refreshLanguage=()=>renderQueryUnderstanding(container,result,onChoose,{onLiteral,compact});
 container.replaceChildren();container.hidden=true;
 if(!result)return;
 const choices=result.suggestions||[];
 if(result.status!=="ambiguous"&&result.status!=="corrected"&&!choices.length)return;
 container.hidden=false;container.className="smart-search "+(compact?"smart-search-compact":"smart-search-result");
 if(!compact){
  container.append(node("h3","",result.status==="ambiguous"?ui("Welches Bauteil meinst du?","Which part do you mean?"):ui("Suchbegriff erkannt","Search term recognised")));
  if(result.original)container.append(node("p","smart-search-original",ui('Deine Eingabe: „','Your search: “')+result.original+ui('“','”')));
 }
 if(result.message){
  const message=!isEnglish()?result.message:result.status==="ambiguous"?"Choose which part you want to search for.":
   (!compact&&result.status==="corrected")?"Searching for “"+partLabel(result.query)+"”.":"Suggested search terms";
  container.append(node("p","smart-search-message",message));
 }
 if(choices.length){const list=node("div","smart-search-choices");for(const item of choices)list.append(chooseButton(item,onChoose,compact));container.append(list);}
 if(onLiteral&&!compact){const button=node("button","smart-search-literal",ui("Mit meiner ursprünglichen Eingabe suchen","Search using my original wording"));button.type="button";button.onclick=onLiteral;container.append(button);}
}
export function bindPartSearchHints(input,container,onChoose){
 input.setAttribute("aria-describedby",[input.getAttribute("aria-describedby"),container.id].filter(Boolean).join(" "));
 let composing=false;
 const render=()=>{
  if(composing)return;
  const result=understandPartQuery(input.value);const suggestions=suggestPartQueries(input.value);
  renderQueryUnderstanding(container,{...result,status:suggestions.length?result.status:"exact",suggestions,
   message:suggestions.length?(result.status==="ambiguous"?result.message:ui("Passende Suchbegriffe","Suggested search terms")):""},onChoose,{compact:true});
 };
 input.addEventListener("input",render);input.addEventListener("compositionstart",()=>{composing=true;});input.addEventListener("compositionend",()=>{composing=false;render();});
 return {clear(){container.replaceChildren();container.hidden=true;},render};
}
