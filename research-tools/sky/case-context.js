/* Source-reviewed public context only. No storage, network, tracking or user-input coordinates. */
(function(root,factory){
 const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.DDHistoricalSky=api;
})(typeof globalThis==='object'?globalThis:this,function(){
 const cases=Object.freeze({
  'featured-rendlesham-1980':{title:'Rendlesham Forest',eventLabel:'December 1980 (multiple reported events)',period:'1980-12',placeRef:'rendlesham-forest-visitor',area:'Rendlesham Forest, Suffolk, United Kingdom',source:'https://www.nationalarchives.gov.uk/explore-the-collection/explore-by-time-period/postwar/ufo-reports/'},
  'featured-nimitz-2004':{title:'USS Nimitz / Tic Tac',eventLabel:'November 2004',period:'2004-11',area:'Off Southern California; encounter position uncertain',source:'https://oversight.house.gov/wp-content/uploads/2023/07/David-Fravor-Statement-for-House-Oversight-Committee.pdf'},
  'featured-roswell-1947':{title:'Roswell incident',eventLabel:'July 1947',period:'1947-07',placeRef:5488441,area:'Roswell region, New Mexico, USA',source:'https://www.archives.gov/research/military/air-force/ufos',preSpaceAge:true},
  'featured-jal-1628':{title:'Japan Airlines Flight 1628',eventLabel:'1986',period:'1986',area:'Alaska; aircraft route, not a single position',source:'https://www.archives.gov/research/topics/uaps/rg-collections'},
  'featured-trans-en-provence-1981':{title:'Trans-en-Provence',eventLabel:'8 January 1981 (reported local date)',localDate:'1981-01-08',period:'1981-01-08',placeRef:2972058,area:'Trans-en-Provence, Var, France',source:'https://www.cnes-geipan.fr/fr/node/48917'}
 });
 for(const value of Object.values(cases))Object.freeze(value);
 const validId=id=>typeof id==='string'&&/^[A-Za-z0-9_-]{1,150}$/.test(id);
 function context(id){
  if(!validId(id))return null;
  const c=Object.hasOwn(cases,id)?cases[id]:null;
  // Unreviewed entries never automatically supply dates, location or witness text.
  return c?{id,...c,reviewed:true}:{id,reviewed:false};
 }
 function href(record){
  if(!record||record.isWitness||record.witnessId||record.private||!validId(String(record.id??'')))return null;
  return '/research-tools/sky/what-was-in-the-sky.html#case='+encodeURIComponent(String(record.id));
 }
 function fromHash(hash){
  if(typeof hash!=='string'||hash.length>300)return null;
  const p=new URLSearchParams(hash.replace(/^#/,''));const keys=[...p.keys()];
  if(keys.length!==1||keys[0]!=='case')return null;
  return context(p.get('case'));
 }
 // Reported local dates may straddle a UTC date boundary. This is a loose
 // compatibility check, not a validated timezone conversion or case match.
 function timeCompatibility(c,utc){
  if(!c||!c.reviewed||!c.period)return 'unknown';
  if(c.preSpaceAge)return 'outside';
  const t=Date.parse(utc),p=c.period;
  if(!Number.isFinite(t))return 'unknown';
  const start=Date.parse(p.length===4?p+'-01-01T00:00:00Z':p.length===7?p+'-01T00:00:00Z':p+'T00:00:00Z');
  const end=new Date(start);
  if(p.length===4)end.setUTCFullYear(end.getUTCFullYear()+1);
  else if(p.length===7)end.setUTCMonth(end.getUTCMonth()+1);
  else end.setUTCDate(end.getUTCDate()+1);
  return t>=start-86400000&&t<end.getTime()+86400000?'within-reported-period':'outside';
 }
 return Object.freeze({context,href,fromHash,timeCompatibility});
});
