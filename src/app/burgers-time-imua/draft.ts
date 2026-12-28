import { stores } from './store';
export function imuaRequest(input: {keywords:string[];rating:number;companion:string;visitType:string;language:string;storeId:string}) {
 const c=stores['burgers-time-imua'];
 if(input.storeId!==c.id) throw new Error('Invalid store');
 if(!Number.isInteger(input.rating)||input.rating<1||input.rating>5) throw new Error('Invalid rating');
 if(input.language!=='ja'&&input.language!=='en') throw new Error('Invalid language');
 if(!input.keywords.length||input.keywords.some(k=>!c.features.keywords.options.ja.includes(k))) throw new Error('Select actual experiences');
 if(input.companion&&!c.features.companion.options.ja.includes(input.companion)) throw new Error('Invalid companion');
 if(input.visitType&&!c.features.visitType.options.ja.includes(input.visitType)) throw new Error('Invalid visit type');
 const keys=[...new Set(input.keywords)];
 return {model:'gpt-4o-mini',temperature:0.7,max_tokens:180,messages:[{role:'system' as const,content:'Edit only the visitor’s actual selected experiences into a brief, editable review draft in the requested language. Do not invent dishes, details, feelings, future intent, or insert promotional/search terms. Do not echo a required rating or pressure a positive review. Preserve the meaning; do not add facts. Output the draft only. The visitor decides whether and what to post.'},{role:'user' as const,content:JSON.stringify({language:input.language,selectedExperiences:keys,rating:input.rating,companion:input.companion,visitType:input.visitType})}]};
}
