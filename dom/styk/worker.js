importScripts('earcut.js','engine.js');
onmessage=e=>{const{id,cmd,graph,M,items}=e.data;try{
 if(cmd==='fitSize')return postMessage({id,done:true,size:Styk.fitSize(graph,M)});
 if(cmd==='repair')return postMessage({id,done:true,...Styk.repair(graph,M)});
 if(cmd==='fitSection')return postMessage({id,done:true,...Styk.fitSection(graph,M)});
 const R=Styk.build(graph,M,items),load=Styk.solve(R);const base=Styk.stats(R,null);
 R.types.forEach((t,i)=>t.ix=i);postMessage({id,R,load,stats:base});
 const sheets=Styk.nest(R).map(s=>({...s,items:s.items.map(i=>({...i,t:i.t.ix}))}));postMessage({id,done:true,sheets});
}catch(x){postMessage({id,done:true,error:String(x&&x.message||x)})}};
