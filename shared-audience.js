// A public room has a repeating timetable anchored to UTC, independent of
// who has the page open. Only the viewer's own movement uses local frame time.
window.makeSharedCabinAudience=function(seats,nav,points,arrival){
  const {seeded}=HouseKit;
  const periodPerTrip=7.2;
  const wrap=(n,d)=>((n%d)+d)%d;
  const clock=()=>performance.timeOrigin/1000+performance.now()/1000;
  const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
  const angle=(a,b)=>Math.atan2(b.x-a.x,b.z-a.z);
  const radius=.188;
  const visitorSeats=new Set([...seats].sort((a,b)=>distance(a,arrival)-distance(b,arrival)).slice(0,2));
  const tracks=seats.filter(seat=>!visitorSeats.has(seat)).map(seat=>({seat,trip:null}));
  const spots=points.filter(p=>nav.clear(p.x,p.z,radius+.035));
  const nearby=(p,r)=>seats.filter(s=>distance(s,p)<r);
  for(const track of tracks){
    const {seat}=track;
    const neighbors=nearby(seat,3).filter(s=>s!==seat);
    const clear=(from,to,margin)=>neighbors.every(s=>nav.misses(from,to,s.x,s.z,margin+(s.benchRadius??.12)));
    const start=(seat.id*47)%spots.length;
    nav.approach(seat,radius,entry=>{
      if(!clear(seat,entry,Math.min(radius,seat.benchRadius??radius))||!clear(entry,entry,radius))return false;
      for(let i=0;i<spots.length;i++){
        const target=spots[(start+i)%spots.length],length=distance(entry,target);
        if(length<.72||length>1.66||!nav.segment(entry,target,radius)||!clear(entry,target,radius+.012))continue;
        track.trip={entry,target,length,heading:angle(entry,target)};
        return true;
      }
      return false;
    });
  }
  // Alternate sides of the room while keeping trips over crossing paths apart.
  const compatible=(a,b)=>{
    const from=a.trip,to=b.trip;
    return nav.corridorsClear(a.seat,from.entry,b.seat,to.entry,.48)&&
      nav.corridorsClear(a.seat,from.entry,to.entry,to.target,.48)&&
      nav.corridorsClear(from.entry,from.target,b.seat,to.entry,.48)&&
      nav.corridorsClear(from.entry,from.target,to.entry,to.target,.48);
  };
  const barTracks=[];
  const barPlaces=[{x:3.64,z:-.43},{x:3.12,z:-.63}];
  const barSeats=tracks.filter(t=>t.trip&&t.seat.rowName==='吧台西长椅');
  const barOptions=(target)=>barSeats.filter(t=>nav.segment(t.trip.entry,target,radius)).sort((a,b)=>b.seat.x-a.seat.x);
  const lead=barOptions(barPlaces[0])[0],follow=barOptions(barPlaces[1]).filter(t=>t!==lead).at(-1);
  if(lead&&follow&&lead.seat!==follow.seat){
    for(const [i,track] of [lead,follow].entries()){
      const {entry}=track.trip,target=barPlaces[i];
      track.trip={entry,target,length:distance(entry,target),heading:angle(entry,target)};
      track.bar={start:22+i*2.65,pause:i?8.5:16.4,point:barPlaces[1-i]};
      barTracks.push(track);
    }
    for(const track of tracks){
      if(track.trip&&!track.bar)track.nearBar=barTracks.some(bar=>!compatible(bar,track));
    }
  }
  const ordered=tracks.filter(t=>t.trip&&!t.bar);
  const tripOrder=[];
  if(ordered.length)tripOrder.push(ordered.shift());
  while(ordered.length){
    const last=tripOrder.at(-1);
    let index=-1,gap=-1;
    ordered.forEach((track,i)=>{
      if(!compatible(last,track))return;
      const d=distance(last.seat,track.seat);
      if(d>gap){index=i;gap=d;}
    });
    // A single empty slot leaves a full trip to clear before the next starts.
    if(index<0){tripOrder.push(null);index=0;}
    tripOrder.push(ordered.splice(index,1)[0]);
  }
  if(tripOrder.length&&!compatible(tripOrder[0],tripOrder.at(-1)))tripOrder.push(null);
  tripOrder.forEach((track,i)=>{if(track)track.departure=i*periodPerTrip;});
  const cycle=tripOrder.length*periodPerTrip;
  const seatOrder=tracks.slice().sort((a,b)=>(b.trip!=null)-(a.trip!=null)||a.seat.id-b.seat.id);
  const pick=seeded(2881);
  for(let i=seatOrder.length-1;i>0;i--){
    // Preserve the more walkable seats for smaller crowds, without crowding one area.
    let start=i;
    while(start>0&&!!seatOrder[start-1].trip===!!seatOrder[i].trip)start--;
    const j=start+Math.floor(pick()*(i-start+1));
    [seatOrder[i],seatOrder[j]]=[seatOrder[j],seatOrder[i]];
  }

  for(const track of barTracks)seatOrder.splice(seatOrder.indexOf(track),1);
  seatOrder.unshift(...barTracks);

  const floor=[];
  for(const p of spots.slice().sort((a,b)=>Number(b.listening)-Number(a.listening))){
    if(floor.length>=22)break;
    if(floor.some(s=>distance(s,p)<.47)||nearby(p,.37).length||
      tracks.some(t=>t.trip&&(!nav.misses(t.trip.entry,t.trip.target,p.x,p.z,.46)||
        !nav.misses(t.seat,t.trip.entry,p.x,p.z,.36))))continue;
    floor.push({...p,yaw:angle(p,{x:-2.3,z:-1.61})});
  }
  return {
    clock,seats:seatOrder,floor,
    phase(time,track){
      if(track.bar)return wrap(time-track.bar.start,93);
      if(!track.trip)return Infinity;
      const age=wrap(time-track.departure,cycle);
      // Share the bar aisle with the group on evenings when the timings overlap.
      if(track.nearBar){
        const relation=wrap(time-age-22,93);
        if(relation<23||relation>93-10)return Infinity;
      }
      return age;
    },
    random:n=>seeded(Math.imul(n,1597334677)^0x61756469),wrap,
  };
};
