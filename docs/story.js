const $=s=>document.querySelector(s);
const copy={
ar:{draft:"نسخة تجريبية خاصة",invitation:"دعوة خاصة إلى",coverSub:"لنا حكاية نودّ أن نشارككم إياها",open:"افتح الدعوة",twoPaths:"طريقان",oneStory:"حكاية واحدة",bismillah:"بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ",title:"حين التقى الجهادُ باليُسر",intro:"لعلّ في أسمائنا شيئًا من حكاياتنا التي لم تُروَ بعد...",jihad:"جهاد",jihadStory:"كانت جهاد تمضي في طريقها، تستعين بالله في كل خطوة، وترجو رفيقًا يهون معه المسير.",yasser:"ياسر",yasserStory:"وكان ياسر يمضي في طريقه، يستعين بالله في كل خطوة، ويرجو قلبًا يأنس به، وروحًا يجد في قربها السكينة.",crossing:"حتى التقى الطريقان...",meeting:"فوجدت جهاد في ياسر يُسرًا، ووجد ياسر في جهاد سَكَنًا.",today:"واليوم، نحتفل بخطوةٍ جديدةٍ في حكايتنا، بقلوبٍ ممتنّة وآمالٍ جميلة، سائلين الله أن يبارك لنا فيما هو آتٍ.",celebration:"فرحة خطوبتنا",invite:"وبكل الحب، يسعدنا أن تشاركونا فرحة خطوبتنا.",friday:"الجمعة",month:"يناير ٢٠٢٧",time:"٣:٠٠ مساءً (موعد مبدئي)",venue:"المكان سيُعلن لاحقًا",rsvpCta:"أخبرونا إن كنتم ستشاركوننا",rsvpLabel:"ننتظركم",rsvpTitle:"هل ستشاركوننا فرحتنا؟",attendanceLegend:"الحضور",yes:"يسعدنا الحضور",no:"لن نتمكن من الحضور",surprise:"لدينا مفاجأة لكم!",surpriseIntro:"بنحضّر لكم مفاجأة صغيرة يوم الاحتفال، ومحتاجين مساعدتكم عشان نخليها مميزة لكل واحد فيكم.",surprisePrompt:"شاركنا إجاباتك وإجابات كل اللي هييجوا معاك.",add:"إضافة شخص آخر",secret:"كل إجابة هتكون جزء من المفاجأة، بس مش هنقول أكتر من كده دلوقتي!",submit:"تأكيد الرد",demoNote:"هذه نسخة تجريبية. يُحفظ الرد على هذا الجهاز فقط، ولن يُرسل إلى أحد.",thankYou:"شكرًا من قلوبنا!",savedDemo:"تم حفظ الرد على هذا الجهاز للتجربة فقط.",edit:"تعديل الرد",tagline:"معه يهونُ الجهاد، ومعها يكتملُ اليُسر.",names:"جهاد وياسر",previewTools:"إعدادات التجربة",previewExplain:"أمثلة على الروابط المخصصة (أسماء خيالية):",reset:"مسح الرد التجريبي",person:"بياناتك",guest:"شخص آخر",guestName:"الاسم",qY:"كلمة واحدة تخطر ببالك لما تفكر في ياسر؟",qJ:"كلمة واحدة تخطر ببالك لما تفكر في جهاد؟",optional:"كلمة واحدة (اختياري)",namePlaceholder:"الاسم",remove:"إزالة",confirmedYes:"متحمّسين نشوفكم ونشارككم فرحتنا!",confirmedNo:"هنفتقد وجودكم، وشكرًا لمشاركتنا الفرحة من بعيد."},
en:{draft:"Private prototype",invitation:"A personal invitation for",coverSub:"We have a story we would love to share with you",open:"Open your invitation",twoPaths:"Two journeys",oneStory:"One story",bismillah:"In the name of Allah, the Most Gracious, the Most Merciful.",title:"When Struggle Met Ease",intro:"Perhaps the names we carry hold a little of the stories we are yet to live...",jihad:"Jihad",jihadStory:"Jihad was walking her own path, trusting Allah with every step, hoping for a companion with whom the journey would feel lighter.",yasser:"Yasser",yasserStory:"Yasser was walking his own path, trusting Allah with every step, hoping to find a kindred heart and a soul whose presence would bring him peace.",crossing:"Until their paths crossed...",meeting:"In Yasser, Jihad found ease. In Jihad, Yasser found sanctuary.",today:"Today, we celebrate a new step in our story, with grateful hearts and beautiful hopes, praying that Allah blesses what lies ahead.",celebration:"Our engagement",invite:"With love and joy, we invite you to share in the celebration of our engagement.",friday:"Friday",month:"January 2027",time:"3:00 PM (provisional)",venue:"Venue to be confirmed",rsvpCta:"Let us know if you can join us",rsvpLabel:"We look forward to seeing you",rsvpTitle:"Will you celebrate with us?",attendanceLegend:"Attendance",yes:"Joyfully attending",no:"Unable to attend",surprise:"We have a surprise for you!",surpriseIntro:"We're preparing a little surprise for the celebration, and we need your help to make it special for everyone.",surprisePrompt:"Share your answers and those of everyone joining you.",add:"Add another person",secret:"Every answer will become part of the surprise, but we won't reveal more just yet!",submit:"Confirm response",demoNote:"This is a prototype. Your response is saved on this device only and will not be sent to anyone.",thankYou:"Thank you from our hearts!",savedDemo:"Your response was saved on this device for demo purposes only.",edit:"Edit response",tagline:"With him, the struggle softens. With her, ease becomes complete.",names:"Jihad & Yasser",previewTools:"Preview controls",previewExplain:"Sample personalized links (fictional names):",reset:"Clear sample response",person:"Your details",guest:"Additional person",guestName:"Name",qY:"What's the first word that comes to mind when you think of Yasser?",qJ:"What's the first word that comes to mind when you think of Jihad?",optional:"One word (optional)",namePlaceholder:"Name",remove:"Remove",confirmedYes:"We can't wait to see you and celebrate together!",confirmedNo:"We'll miss your presence, and thank you for sharing our joy from afar."}};
const profileKey=new URLSearchParams(location.search).get("guest")==="demo-en"?"demo-en":"demo-ar";
const profile=profileKey==="demo-en"?{name:"Alex",lang:"en"}:{name:"نور",lang:"ar"};
const key="jy-prototype-v1:"+profileKey;
let lang=profile.lang, attendance="", people=[{name:profile.name,y:"",j:""}], submitted=false;
try{const saved=JSON.parse(localStorage.getItem(key)||"null");if(saved&&Array.isArray(saved.people)&&saved.people.length){attendance=saved.attendance;people=saved.people;submitted=!!saved.submitted;}}catch{}
const t=k=>copy[lang][k];
function applyLanguage(){document.documentElement.lang=lang;document.documentElement.dir=lang==="ar"?"rtl":"ltr";document.title=t("title")+" | J & Y";document.querySelectorAll("[data-i18n]").forEach(el=>el.textContent=t(el.dataset.i18n));$("#language").textContent=lang==="ar"?"EN":"عربي";$("#language").setAttribute("aria-label",lang==="ar"?"Switch to English":"التبديل إلى العربية");$("#open").setAttribute("aria-label",t("open"));$("#welcome").textContent=profile.name;renderPeople();showStatus();scheduleDraw();}
$("#language").addEventListener("click",()=>{lang=lang==="ar"?"en":"ar";applyLanguage();});
function openInvitation(){if(!$("#open").classList.contains("opened")){$("#open").classList.add("opened");setTimeout(()=>$("#story").scrollIntoView({behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"}),600);}else $("#story").scrollIntoView({behavior:"smooth"});}
$("#open").addEventListener("click",openInvitation);$("#openText").addEventListener("click",openInvitation);
function element(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e}
function renderPeople(){const root=$("#people");root.replaceChildren();people.forEach((person,index)=>{const card=element("section","person");const header=element("div","person-head");header.append(element("strong","",index===0?t("person"):t("guest")));if(index){const rem=element("button","remove",t("remove"));rem.type="button";rem.addEventListener("click",()=>{people.splice(index,1);renderPeople();});header.append(rem)}card.append(header);
for(const [field,label] of [["name","guestName"],["y","qY"],["j","qJ"]]){const id="p"+index+"-"+field;const l=element("label","",t(label));l.htmlFor=id;const input=element("input");input.id=id;input.name=id;input.value=person[field]||"";input.type="text";input.autocomplete=field==="name"?"name":"off";input.placeholder=t(field==="name"?"namePlaceholder":"optional");if(field==="name"){input.required=true;if(index===0)input.readOnly=true;}else input.maxLength=80;input.addEventListener("input",()=>{person[field]=input.value});card.append(l,input);}
root.append(card);});$("#guestCount").textContent=lang==="ar"?"عدد المشاركين: "+people.length.toLocaleString("ar-EG"):"People joining: "+people.length;}
function showStatus(){document.querySelectorAll("[name=attendance]").forEach(el=>el.checked=el.value===attendance);$("#attending").hidden=attendance!=="yes";$("#attending").querySelectorAll("input").forEach(el=>el.disabled=attendance!=="yes");$("#rsvpForm").hidden=submitted;$("#confirmation").hidden=!submitted;$("#confirmationMessage").textContent=t(attendance==="yes"?"confirmedYes":"confirmedNo");}
document.querySelectorAll("[name=attendance]").forEach(r=>r.addEventListener("change",()=>{attendance=r.value;showStatus()}));$("#add").addEventListener("click",()=>{people.push({name:"",y:"",j:""});renderPeople();$("#p"+(people.length-1)+"-name").focus()});
$("#rsvpForm").addEventListener("submit",e=>{e.preventDefault();if(!attendance)return;submitted=true;try{localStorage.setItem(key,JSON.stringify({attendance,people,submitted}));}catch{}showStatus();$("#confirmation").scrollIntoView({behavior:"smooth",block:"center"});});
$("#edit").addEventListener("click",()=>{submitted=false;showStatus();$("#rsvpForm").scrollIntoView({behavior:"smooth",block:"start"});});$("#reset").addEventListener("click",()=>{try{localStorage.removeItem(key)}catch{}attendance="";people=[{name:profile.name,y:"",j:""}];submitted=false;renderPeople();showStatus();$("#rsvp").scrollIntoView({behavior:"smooth"});});

const clamp=(n,min=0,max=1)=>Math.max(min,Math.min(max,n));
const smooth=x=>{x=clamp(x);return x*x*(3-2*x)};
const lerp=(a,b,t)=>a+(b-a)*t;
const phase=(p,a,b)=>smooth((p-a)/(b-a));
const J_START=[174, 49, 160, 65, 151, 85, 167, 113, 182, 139, 200, 154, 188, 179, 175, 205, 156, 209, 165, 232, 169, 244, 188, 258, 196, 270, 202, 279, 202, 286, 203, 291], J_END=[155, 169, 166, 143, 187, 147, 203, 152, 217, 155, 224, 151, 228, 145, 216, 161, 180, 164, 163, 186, 143, 215, 168, 239, 197, 226, 212, 219, 221, 210, 226, 198];
const Y_START=[181, 28, 196, 54, 211, 65, 214, 93, 215, 119, 194, 138, 190, 166, 185, 196, 204, 213, 216, 229, 224, 241, 215, 259, 195, 273, 181, 281, 178, 285, 179, 291], Y_END=[191, 44, 183, 76, 212, 108, 241, 145, 264, 176, 267, 210, 241, 234, 218, 257, 180, 258, 155, 248, 128, 239, 114, 220, 118, 197, 121, 162, 172, 115, 180, 87];
function makePath(arr){let d="M "+arr.slice(0,2).join(" ");for(let i=2;i<arr.length;i+=6)d+=" C "+arr.slice(i,i+6).join(" ");return d;}
const pJ=$("#pathJ"),pY=$("#pathY"),J=$("#jeemGroup"),Y=$("#yaaGroup");
const jTrace=$("#jInkTrace"),yTrace=$("#yInkTrace"),jInk=$("#jInk"),yInk=$("#yInk");
const jFull=$("#jFullInk"),yFull=$("#yFullInk"),jDot=$("#jDot"),yDot1=$("#yDot1"),yDot2=$("#yDot2");
const branches=$("#botanicalBranches"),upper=$("#upperBranch"),lower=$("#lowerBranch");
const reduced=matchMedia("(prefers-reduced-motion: reduce)");
const chapters=[...document.querySelectorAll(".chapter")];
const opacity=(el,v)=>el.setAttribute("opacity",String(clamp(v)));
function transformAround(el,dx,dy,scale,cx,cy){el.setAttribute("transform","translate("+dx+" "+dy+") translate("+cx+" "+cy+") scale("+scale+") translate("+(-cx)+" "+(-cy)+")");}
function dot(el,v,x,y){opacity(el,v);transformAround(el,0,lerp(5,0,v),lerp(.72,1,v),x,y);}
function strokeForm(path,start,end,morph,ink,reveal,inkGroup,trace,full) {
 path.setAttribute("d",makePath(start.map((v,i)=>lerp(v,end[i],morph))));
 path.setAttribute("stroke-width",String(lerp(2.6,5.0,morph)));
 opacity(path,1-phase(ink,.12,.72));
 opacity(inkGroup,phase(ink,0,.28));
 trace.setAttribute("stroke-dashoffset",String(1-reveal));
 opacity(full,phase(reveal,.91,1));
}


const svgNS="http://www.w3.org/2000/svg";
const root=$("#story"),liveSvg=$("#journey"),railsLayer=$("#fullVineStems"),weaveLayer=$("#wovenMeeting");
const landscape=$(".scene-landscape"),focus=$(".scene-focus");
function svgNode(tag,attr={}){const n=document.createElementNS(svgNS,tag);Object.entries(attr).forEach(([k,v])=>n.setAttribute(k,v));return n;}
function leaf(type,i){
 const g=svgNode("g",{opacity:0}),motion=svgNode("g",{class:"leaf-motion"});
 motion.style.animationDelay=(-.63*i)+"s";motion.style.animationDuration=(4.9+(i%5)*.47)+"s";
 motion.appendChild(svgNode("use",{href:"#"+type+"Sprite"+(i%2+1)}));g.appendChild(motion);return g;
}
function stem(layer,type,color,width,count){
 const g=svgNode("g"),path=svgNode("path",{class:"long-stem",stroke:color,"stroke-width":width,pathLength:1,"stroke-dasharray":"1 1","stroke-dashoffset":1});
 g.appendChild(path);const leaves=Array.from({length:count},(_,i)=>{const el=leaf(type,i);g.appendChild(el);return el;});
 layer.appendChild(g);return {g,path,leaves,type,anchors:[]};
}
const sageRail=stem(railsLayer,"sage","#78947F",2.6,56),oliveRail=stem(railsLayer,"olive","#436d50",2.5,56);
const twigs=[];
for(let side of ["sage","olive"])for(let i=0;i<8;i++)twigs.push({side,i,stem:stem(railsLayer,side,side==="sage"?["#779481","#96aa8e","#607e67"][i%3]:["#496e4d","#72865e","#185844"][i%3],1.5,5+(i%3))});
const sageEmbrace=stem(weaveLayer,"sage","#78947F",2.5,23),oliveEmbrace=stem(weaveLayer,"olive","#185844",2.4,23);
const jPathLeaves=Array.from({length:8},(_,i)=>{const el=leaf("sage",i);$("#jPathLeaves").append(el);return el;});
const yPathLeaves=Array.from({length:10},(_,i)=>{const el=leaf("olive",i);$("#yPathLeaves").append(el);return el;});
function cacheAnchors(stem,scale=1,reverse=false){
 const length=stem.path.getTotalLength();stem.anchors=[];
 if(!length)return;
 stem.leaves.forEach((el,i)=>{
  const t=(i+1)/(stem.leaves.length+1),v=reverse?1-t:t,L=v*length;
  const po=stem.path.getPointAtLength(L),a=stem.path.getPointAtLength(Math.max(0,L-.6)),b=stem.path.getPointAtLength(Math.min(length,L+.6));
  const angle=Math.atan2(b.y-a.y,b.x-a.x)*180/Math.PI+(reverse?180:0);
  const side=i%2?-1:1;const rotation=angle+90+side*(36+(i%4)*11);
  const size=scale*(.78+.37*Math.sin((i+1)*1.17)**2);
  stem.anchors.push({el,x:po.x,y:po.y,t,rotation,size});
 });
}
function paintStem(stem,growth,alpha=1){
 stem.path.setAttribute("stroke-dashoffset",String(1-clamp(growth)));
 opacity(stem.g,alpha);
 for(const a of stem.anchors){
  const unfurl=phase(growth,a.t-.075,a.t+.026),scale=a.size*lerp(.2,1,unfurl);
  a.el.setAttribute("transform","translate("+a.x+" "+a.y+") rotate("+a.rotation+") scale("+scale+")");
  opacity(a.el,unfurl);
 }
}
function makeStem(stem,d,scale){stem.path.setAttribute("d",d);cacheAnchors(stem,scale);}
function movingLeaves(path,leaves,growth,fade,scale){
 let length=path.getTotalLength();if(!length)return;
 leaves.forEach((el,i)=>{
  const frac=(i+1)/(leaves.length+1),v=(1-frac)*length;
  const q=path.getPointAtLength(v),a=path.getPointAtLength(Math.max(0,v-.3)),b=path.getPointAtLength(Math.min(length,v+.3));
  const rot=Math.atan2(b.y-a.y,b.x-a.x)*180/Math.PI+270+(i%2?1:-1)*(47+i%3*12);
  const u=phase(growth,frac-.12,frac+.07),z=scale*lerp(.2,1,u);
  el.setAttribute("transform","translate("+q.x+" "+q.y+") rotate("+rot+") scale("+z+")");
  opacity(el,u*fade);
 });
}
let geom=null,measureKey="",ticking=false;
function boxLocal(el,storyY){const b=el.getBoundingClientRect();return {x:b.left,y:b.top-storyY,w:b.width,h:b.height,cx:b.left+b.width/2,cy:b.top-storyY+b.height/2};}
function measure(){
 const rect=root.getBoundingClientRect(),W=root.clientWidth,H=root.offsetHeight,V=innerHeight;
 const mobile=W<=760,artW=W;const a=chapters.map(c=>boxLocal(c,rect.top));
 const j=a[1],y=a[2],cross=a[3],last=a[4],intro=a[0];
 const L=W*(mobile?.105:.145),R=W-L;
 // The branch paths wander down the entire actual document, with natural, non-mirrored bends.
 const leafScale=mobile?.77:1.33;
 const endL={x:W*.105,y:cross.y+V*.08},endR={x:W*.895,y:cross.y+V*.06};
 const sageD="M "+(L*.60)+" -35 C "+(L*.45)+" "+(intro.cy*.28)+" "+(L+W*.045)+" "+(intro.cy*.65)+" "+(L+W*.008)+" "+intro.cy+
 " C "+(L-W*.03)+" "+(intro.y+intro.h*.78)+" "+(L+W*.065)+" "+(j.y+j.h*.22)+" "+(L+W*.078)+" "+j.cy+
 " C "+(L+W*.10)+" "+(j.y+j.h*.79)+" "+(L-W*.055)+" "+(y.y+y.h*.21)+" "+(L-W*.045)+" "+y.cy+
 " C "+(L-W*.028)+" "+(y.y+y.h*.93)+" "+(endL.x-W*.037)+" "+(endL.y-80)+" "+endL.x+" "+endL.y;
 const oliveD="M "+(R+W*.07)+" -25 C "+(R+W*.03)+" "+(intro.cy*.22)+" "+(R-W*.055)+" "+(intro.cy*.60)+" "+(R-W*.015)+" "+intro.cy+
 " C "+(R+W*.012)+" "+(intro.y+intro.h*.92)+" "+(R+W*.045)+" "+(j.y+j.h*.22)+" "+(R+W*.036)+" "+j.cy+
 " C "+(R+W*.010)+" "+(j.y+j.h*.88)+" "+(R-W*.095)+" "+(y.y+y.h*.22)+" "+(R-W*.066)+" "+y.cy+
 " C "+(R-W*.064)+" "+(y.y+y.h*.84)+" "+(endR.x+W*.035)+" "+(endR.y-100)+" "+endR.x+" "+endR.y;
 liveSvg.setAttribute("viewBox","0 0 "+W+" "+H);liveSvg.setAttribute("preserveAspectRatio","none");
 sageRail.path.setAttribute("stroke-width",mobile?1.7:2.65);oliveRail.path.setAttribute("stroke-width",mobile?1.7:2.45);
 makeStem(sageRail,sageD,leafScale);makeStem(oliveRail,oliveD,leafScale*.96);
 // Lateral twigs start physically on their parent rail and spread organically outward or toward the centre.
 twigs.forEach(({side,i,stem:st})=>{
  const rail=side==="sage"?sageRail:oliveRail,len=rail.path.getTotalLength(),t=[.07,.16,.29,.38,.51,.63,.75,.88][i];
  const pt=rail.path.getPointAtLength(t*len),sign=side==="sage"?1:-1;
  const outward=i%3===0?-1:1;
  const span=W*(mobile?.042:.057)*(i%2?1.05:1.25);
  const stretch=(mobile?65:95)+(i%3)*16,dx=sign*outward*span;
  const d="M "+pt.x+" "+pt.y+" C "+(pt.x+dx*.68)+" "+(pt.y-stretch*.05)+" "+(pt.x+dx*1.23)+" "+(pt.y-stretch*.52)+" "+(pt.x+dx*.87)+" "+(pt.y-stretch);
  st.path.setAttribute("stroke-width",mobile?1:1.6);
  makeStem(st,d,leafScale*(i%2?.84:.96));st.revealT=t;
 });
 geom={W,H,V,mobile,a,L,R,endL,endR,j,y,cross,last,intro,leafScale};
}
const posGroup=(el,cx,cy,scale,localX,localY)=>el.setAttribute("transform","translate("+(cx-localX*scale)+" "+(cy-localY*scale)+") scale("+scale+")");
function draw(){
 ticking=false;
 const rect=root.getBoundingClientRect(),W=root.clientWidth,H=root.offsetHeight,V=innerHeight,top=parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--top"))||54;
 const newKey=[W,H,V].join(":");
 if(!geom||newKey!==measureKey){measure();measureKey=newKey;}
 const {mobile,a,j,y,cross,last,intro,leafScale,endL,endR}=geom;
 const viewY=top+(V-top)*.50-rect.top,tipY=top+(V-top)*.93-rect.top;
 const reducedMotion=reduced.matches;
 // The rails are long, continuous foliage; their growth follows the visitor down the page.
 const grL=clamp((tipY+V*.13)/(endL.y+30)),grR=clamp((tipY+V*.10)/(endR.y+30));
 paintStem(sageRail,reducedMotion?1:grL,.95);paintStem(oliveRail,reducedMotion?1:grR,.95);
 twigs.forEach(({side,stem:st})=>{
  const gr=side==="sage"?grL:grR;
  paintStem(st,reducedMotion?1:phase(gr,st.revealT-.025,st.revealT+.09),.87);
 });
 // Art transforms happen alongside the actual paragraphs, inside the continuous stem composition.
 const jm=reducedMotion?1:phase(viewY,j.cy-V*.42,j.cy-V*.06),ji=reducedMotion?1:phase(viewY,j.cy-V*.20,j.cy+V*.06);
 const ym=reducedMotion?1:phase(viewY,y.cy-V*.42,y.cy-V*.06),yi=reducedMotion?1:phase(viewY,y.cy-V*.20,y.cy+V*.06);
 strokeForm(pJ,J_START,J_END,jm,ji,ji,jInk,jTrace,jFull);
 strokeForm(pY,Y_START,Y_END,ym,yi,yi,yInk,yTrace,yFull);
 movingLeaves(pJ,jPathLeaves,lerp(.65,1,jm),1-phase(jm,.18,.96),1.05);
 movingLeaves(pY,yPathLeaves,lerp(.65,1,ym),1-phase(ym,.18,.96),1.04);
 dot(jDot,phase(ji,.63,1),199,190);dot(yDot1,phase(yi,.62,.91),171,277);dot(yDot2,phase(yi,.72,1),199,276);
 // A hybrid encounter: the phrase remains in place while sage and olive curl around it.
 // Once the embrace is complete, the phrase softens and letters settle into the monogram below.
 const crossText=boxLocal($(".crossing .chapter-inner"),rect.top);
 const approach=reducedMotion?(viewY>=cross.y?1:0):phase(viewY,cross.y-V*.36,cross.y+V*.35);
 const dissolve=reducedMotion?0:phase(viewY,cross.y+V*.67,cross.y+V*1.19);
 const union=reducedMotion?(viewY>=last.y?1:0):phase(viewY,cross.y+V*.76,last.y+last.h*.38);
 const cy=crossText.cy,xC=W*.50,extra=mobile?23:55;
 const frameL=Math.max(W*.045,crossText.x-extra),frameR=Math.min(W*.955,crossText.x+crossText.w+extra);
 const frameT=cy-crossText.h*.5-(mobile?28:58),frameB=cy+crossText.h*.5+(mobile?28:62);
 const finalScale=Math.min((mobile?W*.79:W*.42)/344,mobile?1.35:1.76),finalCy=last.y+last.h*.37;
 const targetX=W*.5-172*finalScale,targetY=finalCy-151.5*finalScale;
 const exitY=lerp(frameB+V*.13,finalCy+112*finalScale,union);
 const centerShift=lerp(cy,finalCy,union);
 const eLeft=lerp(frameL,xC-finalScale*145,union),eRight=lerp(frameR,xC+finalScale*145,union);
 const et=lerp(frameT,centerShift-finalScale*110,union),eb=lerp(frameB,centerShift+finalScale*122,union);
 // Both living rails continue around the phrase and cross each other below it.
 const dS="M "+endL.x+" "+endL.y+" C "+(endL.x-W*.035)+" "+(et-45)+" "+(eLeft-W*.024)+" "+(et-38)+" "+(eLeft+10)+" "+(et+4)+
 " C "+(eLeft-W*.05)+" "+(cy-15)+" "+(eLeft+W*.020)+" "+(eb-32)+" "+(xC-W*.035)+" "+(eb+4)+
 " C "+(xC+W*.10)+" "+(eb+29)+" "+(eRight-W*.05)+" "+(exitY-18)+" "+(xC+finalScale*92)+" "+exitY;
 const dO="M "+endR.x+" "+endR.y+" C "+(endR.x+W*.025)+" "+(et-68)+" "+(eRight+W*.018)+" "+(et-15)+" "+(eRight-12)+" "+(et+4)+
 " C "+(eRight+W*.038)+" "+(cy+7)+" "+(eRight-W*.046)+" "+(eb-22)+" "+(xC+W*.026)+" "+(eb+7)+
 " C "+(xC-W*.13)+" "+(eb+37)+" "+(eLeft+W*.04)+" "+(exitY-15)+" "+(xC-finalScale*105)+" "+exitY;
 makeStem(sageEmbrace,dS,leafScale);makeStem(oliveEmbrace,dO,leafScale*.96);
 paintStem(sageEmbrace,approach,(1-phase(union,.78,1))*.97);paintStem(oliveEmbrace,approach,(1-phase(union,.78,1))*.97);
 $(".crossing .chapter-inner").style.opacity=String(1-dissolve);
 $(".crossing .chapter-inner").style.transform="translateY("+(-8*dissolve)+"px)";
 // Letters grow on their own side, follow their respective vines and then nest exactly.
 const startJX=mobile?W*.163:W*.255,startYX=mobile?W*.832:W*.745;
 const jS=mobile?Math.min(.99,W/385):Math.min(2.27,W/525);
 const yS=mobile?Math.min(.72,W/555):Math.min(1.67,W/730);
 const jTravel=phase(viewY,j.cy+V*.18,cross.y+V*.38),yTravel=phase(viewY,y.cy+V*.20,cross.y+V*.38);
 const jFrameX=mobile?W*.085:frameL-W*.045,yFrameX=mobile?W*.91:frameR+W*.045;
 const jArrivalS=mobile?.54:1.18,yArrivalS=mobile?.40:.88;
 const jx=lerp(startJX,jFrameX,jTravel),jy=lerp(j.cy,cy,jTravel),js=lerp(jS,jArrivalS,jTravel);
 const yx=lerp(startYX,yFrameX,yTravel),yy=lerp(y.cy,cy,yTravel),ys=lerp(yS,yArrivalS,yTravel);
 // While the other person is reading, the traveling letter retreats softly into the foliage.
 const jTravelFade=(1-phase(jTravel,.07,.30))+phase(jTravel,.72,.99);
 const yTravelFade=(1-phase(yTravel,.07,.30))+phase(yTravel,.72,.99);
 const jEndX=targetX+190*finalScale,jEndY=targetY+190*finalScale;
 const yEndX=targetX+186*finalScale,yEndY=targetY+152*finalScale;
 posGroup(J,lerp(jx,jEndX,union),lerp(jy,jEndY,union),lerp(js,finalScale,union),190,190);
 posGroup(Y,lerp(yx,yEndX,union),lerp(yy,yEndY,union),lerp(ys,finalScale,union),186,152);
 opacity(J,Math.max(union,clamp(jTravelFade)*lerp(1,mobile?.63:.89,approach)));
 opacity(Y,Math.max(union,clamp(yTravelFade)*lerp(1,mobile?.61:.88,approach)));
 const leafGrowth=reducedMotion?1:phase(union,.68,1);
 branches.setAttribute("transform","translate("+targetX+" "+targetY+") scale("+finalScale+")");
 opacity(branches,leafGrowth);
 // The illustrated landscape drifts gently behind all chapters and softens at the union.
 const bg=clamp(viewY/geom.H);landscape.style.transform="translate3d("+lerp(-2.2,2.2,bg)+"%,"+lerp(1.7,-1.5,bg)+"%,0) scale("+lerp(1.045,1.10,bg)+")";
 landscape.style.filter="saturate("+lerp(1,.83,approach)+") blur("+lerp(0,1.05,union)+"px)";
 focus.style.opacity=String(lerp(.20,.62,approach));
}
function scheduleDraw(){if(!ticking){ticking=true;requestAnimationFrame(draw)}}
addEventListener("scroll",scheduleDraw,{passive:true});addEventListener("resize",()=>{measureKey="";scheduleDraw()});
if(reduced.addEventListener)reduced.addEventListener("change",scheduleDraw);
if(document.fonts&&document.fonts.ready)document.fonts.ready.then(()=>{measureKey="";scheduleDraw()});
applyLanguage();
