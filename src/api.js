import axios from 'axios';
const http=axios.create({timeout:90000});

export const DEMO = import.meta.env.VITE_DEMO_MODE === 'true';
const local = ['localhost', '127.0.0.1'].includes(window.location.hostname);
const API_URL = (import.meta.env.VITE_API_URL || (local ? 'http://localhost:8000' : 'https://deco-my-tree-clone.onrender.com')).replace(/\/$/, '');
const TOKEN_KEY='deco_session_token';
export function getToken(){return localStorage.getItem(TOKEN_KEY)}
export function saveToken(token){if(token)localStorage.setItem(TOKEN_KEY,token);else localStorage.removeItem(TOKEN_KEY)}
const SEED_USER={id:'preview-owner',username:'Nalin'};
const sampleOrnaments=['ball','star','heart','gift','bell','snowflake','candy','lantern','ball','star','lantern','heart','ball','gift','snowflake','bell','candy','ball','star','heart','ball','lantern','gift','snowflake'];
const palette=['gold','red','silver','blue','green','purple'];
export const SAMPLE_MESSAGES=sampleOrnaments.map((ornament,i)=>({id:'sample-'+i,treeId:'preview-2026',ornament,color:palette[i%6],sender:['Aarav','Meera','Santa','A friend'][i%4],content:['Wishing you the warmest Christmas!','Here’s to more adventures in the new year.','Never stop shining!','Glad we met. Merry Christmas!'][i%4],createdAt:new Date(Date.UTC(2026,11,1,0,i)).toISOString(),canRead:false}));
const readStore=()=>{
  try{const s=JSON.parse(localStorage.getItem('deco-preview-v1'));if(s?.trees&&s?.messages)return s}catch{}
  const trees=[{id:'preview-2026',name:'Nalin’s Christmas tree',season:2026,ownerId:SEED_USER.id,createdAt:'2026-12-01T00:00:00Z'},{id:'preview-2025',name:'Christmas memories',season:2025,ownerId:SEED_USER.id,createdAt:'2025-12-01T00:00:00Z'}];
  return {trees,messages:[...SAMPLE_MESSAGES,...SAMPLE_MESSAGES.slice(0,8).map((m,i)=>({...m,id:'archive-'+i,treeId:'preview-2025',createdAt:'2025-12-01T00:00:00Z'}))]};
};
let demoStore=DEMO?readStore():null;
function persist(){localStorage.setItem('deco-preview-v1',JSON.stringify(demoStore))}
const demoToken=()=>localStorage.getItem('deco-preview-owner')==='yes'?'demo-owner':null;
const demoView=t=>({...t,isOwner:!!demoToken(),archived:t.season!==2026,unlockAt:new Date(Date.UTC(t.season,11,25)).toISOString()});
export const api={
  token:()=>DEMO?demoToken():getToken(),
  async season(){return DEMO?2026:(await http.get(API_URL+'/season')).data.year},
  async me(){return DEMO?(demoToken()?SEED_USER:null):(await http.get(API_URL+'/me',config())).data},
  async login(username,password,signup=false){
    if(DEMO){localStorage.setItem('deco-preview-owner','yes');return SEED_USER}
    const {data}=await http.post(API_URL+(signup?'/signup':'/login'),{username,password});
    saveToken(data.token);return {id:data.id,username:data.username};
  },
  async logout(){
    if(DEMO){localStorage.removeItem('deco-preview-owner');return}
    const cfg=config();saveToken(null);await http.post(API_URL+'/logout',{},cfg);
  },
  async trees(){return DEMO?demoStore.trees.map(demoView).sort((a,b)=>b.season-a.season||b.createdAt.localeCompare(a.createdAt)):(await http.get(API_URL+'/user-trees',config())).data},
  async tree(id){
    if(DEMO){const t=demoStore.trees.find(x=>x.id===id);if(!t)throw Error('Tree not found');return demoView(t)}
    return (await http.get(API_URL+'/trees/'+encodeURIComponent(id),config())).data;
  },
  async messages(id){
    if(DEMO){const t=demoStore.trees.find(x=>x.id===id);if(!t)throw Error('Tree not found');const isOwner=!!demoToken(),canRead=isOwner&&new Date()>=new Date(Date.UTC(t.season,11,25));
      return demoStore.messages.filter(x=>x.treeId===id).map(m=>({...m,sender:isOwner?m.sender:null,content:canRead?m.content:null,canRead})).reverse();}
    return (await http.get(API_URL+'/messages/'+encodeURIComponent(id),config())).data;
  },
  async create(name){
    if(DEMO){if(!demoToken())throw Error('Sign in first');if(!name?.trim())throw Error('Tree name cannot be blank');const t={id:crypto.randomUUID(),name,ownerId:SEED_USER.id,season:2026,createdAt:new Date().toISOString()};demoStore.trees.unshift(t);persist();return demoView(t)}
    return (await http.post(API_URL+'/trees',{name},config())).data;
  },
  async decorate(message){
    if(DEMO){const t=demoStore.trees.find(x=>x.id===message.treeId);if(!t||t.season!==2026)throw Error('Tree is archived');demoStore.messages.push({...message,id:crypto.randomUUID(),createdAt:new Date().toISOString()});persist();return}
    await http.post(API_URL+'/messages',message);
  },
  async remove(id){
    if(DEMO){if(!demoToken())throw Error('Sign in first');const message=demoStore.messages.find(m=>m.id===id);const tree=demoStore.trees.find(t=>t.id===message?.treeId);if(!tree||tree.season!==2026)throw Error('This tree is archived');demoStore.messages=demoStore.messages.filter(m=>m.id!==id);persist();return}
    await http.delete(API_URL+'/messages/'+encodeURIComponent(id),config());
  }
};
function config(){const token=getToken();return token?{headers:{Authorization:'Bearer '+token}}:{}}
export const errorMessage=e=>typeof e?.response?.data?.detail==='string'?e.response.data.detail:e?.response?.status===401?'Please sign in again.':e?.message||'Something went wrong. Please try again.';
