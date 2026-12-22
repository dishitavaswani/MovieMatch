import {createReadStream,readFileSync,writeFileSync} from 'node:fs';
import {createInterface} from 'node:readline';
const root='data/ml-32m/';
const excluded=new Set(JSON.parse(readFileSync(root+'replay-excluded.json')).map(String));
const catalog=new Set(JSON.parse(readFileSync(root+'replay-catalog.json')).movies.map(m=>m.id));
const users=[];
let id,ratings=[];
const lines=createInterface({input:createReadStream(root+'ratings.csv'),crlfDelay:Infinity});
for await(const line of lines) {
  const [user,movie,rating,time]=line.split(',');
  if(user!==id) {
    if(ratings.length>=450) users.push({id,ratings});
    if(users.length===1800) break;
    ratings=[];
    id=user;
  }
  if(!excluded.has(user) && catalog.has(+movie)) ratings.push([+movie,+rating,+time]);
}
if(users.length<1800 || users.some(p=>excluded.has(p.id))) throw Error('Insufficient training users');
writeFileSync(root+'attention-training.json',JSON.stringify(users.map(p=>p.ratings)));
console.log(users.length,'separate reviewers',users.reduce((n,u)=>n+u.ratings.length,0),'ratings');
