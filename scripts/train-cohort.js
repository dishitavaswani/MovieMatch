import {createReadStream,readFileSync,writeFileSync} from 'node:fs';
import {createInterface} from 'node:readline';

const root='data/ml-32m/';
const excluded=new Set(JSON.parse(readFileSync(root+'replay-excluded.json')).map(String));
const catalog=new Set(JSON.parse(readFileSync(root+'replay-catalog.json')).movies.map(m=>m.id));
const stats=new Map();
let id,rows=[],reviewers=0,ratings=0;
function finish(){
  if(rows.length<1000) return;
  reviewers++;
  ratings+=rows.length;
  for(const value of rows){
    const key=Math.abs(value);
    const item=stats.get(key)||[0,0];
    item[0]+=Number(value>0);
    item[1]++;
    stats.set(key,item);
  }
}
for await(const line of createInterface({input:createReadStream(root+'ratings.csv'),crlfDelay:Infinity})){
  const [user,movie,rating]=line.split(',');
  if(user!==id){finish();id=user;rows=[];}
  if(!excluded.has(user) && catalog.has(+movie)) rows.push(+rating>=4?+movie:-movie);
}
finish();
if(!reviewers) throw Error('No eligible reviewers');
writeFileSync('data/cohort.json',JSON.stringify({reviewers,ratings,items:Object.fromEntries(stats)}));
console.log({reviewers,ratings,movies:stats.size});
