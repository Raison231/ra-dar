/* РаДар · мэтчинг двух людей по всем граням системы + профилю */
(function(){
const R=window.RCORE;
const RW={'зеркало':92,'резонанс':86,'порождение':80,'буст':74,'полярность':70,'поле':58,'двойник':62};
const TYPES={biz:['Партнёрство','#FFB21A','дело, сделки, общий проект'],love:['Отношения','#FF7A9A','близость, доверие, семья'],friend:['Дружба','#7CE0B0','лёгкость, общие интересы'],mentor:['Наставничество','#9FB7FF','один ведёт — другой растёт'],art:['Творчество','#E8A2FF','контент, идеи, совместные запуски']};
const nums=o=>[o.L,o.R,o.B,o.top];
const has=(o,...d)=>nums(o).some(x=>d.includes(x));
function pair(a,b,me,other){
 const rL=R.rel17(a.L,b.L),rR=R.rel17(a.R,b.R),rT=R.rel17(a.top,b.top);
 const base=(RW[rL[0]]*1.2+RW[rR[0]]+RW[rT[0]]*1.1)/3.3;
 const s={biz:base,love:base,friend:base,mentor:base,art:base};
 /* отношения: 2 и 6 — связь и сердце; зеркало и резонанс по сознанию */
 if(['зеркало','резонанс'].includes(rL[0]))s.love+=12;
 [a,b].forEach(o=>{if([o.L,o.top].includes(2))s.love+=7;if([o.L,o.top].includes(6))s.love+=8});
 if(rT[0]==='зеркало')s.love+=6;
 if(a.L===5&&b.L===5)s.love-=10;
 /* дело: 4 и 8 — система и материя, порождение и полярность по действию, 1↔8 */
 if(has(a,4,8)||has(b,4,8))s.biz+=8;if(['порождение','полярность','зеркало'].includes(rR[0]))s.biz+=10;
 if((has(a,1)&&has(b,8,4))||(has(b,1)&&has(a,8,4)))s.biz+=7;if(has(a,5)||has(b,5))s.biz+=5;
 /* дружба: один цикл, 3-5-7 */
 if(rL[0]==='резонанс'||rL[0]==='двойник')s.friend+=10;if(has(a,3,5,7)&&has(b,3,5,7))s.friend+=9;
 /* наставничество: 9 и мастер-числа против молодой энергии */
 const big=o=>has(o,9)||(o.master||[]).length>0;if(big(a)!==big(b))s.mentor+=13;if((has(a,9)&&has(b,1))||(has(b,9)&&has(a,1)))s.mentor+=6;
 /* творчество */
 if(has(a,3,7)||has(b,3,7))s.art+=8;if(has(a,3)&&has(b,5,9)||has(b,3)&&has(a,5,9))s.art+=7;
 /* цели из профиля */
 const look=new Set([...(me&&me.look||[]),...(other&&other.look||[])]);
 if(['Партнёров','Инвестора','Клиентов','Команду','Работу'].some(x=>look.has(x)))s.biz+=6;
 if(look.has('Друзей'))s.friend+=8;if(look.has('Наставника'))s.mentor+=8;if(look.has('Проект')){s.art+=4;s.biz+=3}
 const cats=x=>new Set((x&&x.biz||[]).map(b=>b.cat));const ca=cats(me),cb=cats(other);const shared=[...ca].filter(c=>cb.has(c)).length;
 const myLook=new Set(me&&me.look||[]),theirLook=other&&other.look||[];const common=theirLook.filter(x=>myLook.has(x)).length;
 Object.keys(s).forEach(k=>s[k]=Math.max(20,Math.min(99,Math.round(s[k]))));
 const best=Object.entries(s).sort((x,y)=>y[1]-x[1])[0][0];
 const pct=Math.min(99,Math.round(s[best]*.62+base*.38+shared*3+common*3));
 const cold=a.L===5||b.L===5;
 const code=R.UNION23[R.red(a.top+b.top)]||'Союз';
 return{pct,best,type:TYPES[best],s,rel:rL,code,rt:R.REL23[rL[0]]||[],argue:[(R.ARGUE2||R.ARGUE23)[a.L],R.ARGUE23[b.L]],cold,
  tone:cold?'Лёгкий деловой союз: пятёрка сводит людей и миры, но не держит — договаривайтесь о целях, а не о привязанности.':(best==='love'?'Тёплый союз: вы чувствуете друг друга глубже слов.':best==='biz'?'Рабочий союз: вместе быстрее превращаете идеи в результат.':best==='mentor'?'Союз роста: один держит масштаб, другой даёт свежий импульс.':best==='art'?'Творческий союз: идеи рождаются в диалоге.':'Лёгкий союз: с вами просто и весело.')}}
window.RMATCH={pair,TYPES,RW};
})();
