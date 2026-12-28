'use server';
import OpenAI from 'openai';
import { imuaRequest } from './draft';
const limits = new Map<string,{count:number;until:number}>();
export async function generateReview(keywords:string[],_staff:string,rating:number,companion:string,_gender:string,visitType:string,language:string,clientId:string,storeId:string) {
 const request=imuaRequest({keywords,rating,companion,visitType,language,storeId});
 const key=process.env.OPENAI_API_KEY;
 if(!key) throw new Error('API key is not configured');
 const now=Date.now();
 for(const [id,value] of limits) if(value.until<=now) limits.delete(id);
 const limit=limits.get(clientId);
 if(limit&&limit.count>=6) throw new Error('Please try again in a minute.');
 limits.set(clientId,{count:(limit?.count??0)+1,until:limit?.until??now+60000});
 const response=await new OpenAI({apiKey:key,maxRetries:0,timeout:15000}).chat.completions.create(request);
 const draft=response.choices[0]?.message.content?.trim();
 if(!draft) throw new Error('Empty draft');
 return draft;
}
