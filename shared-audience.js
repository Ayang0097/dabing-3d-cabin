// A public room has a repeating timetable anchored to UTC, independent of
// who has the page open. Only the viewer's own movement uses local frame time.
window.makeSharedCabinAudience=function(seats,nav,points,arrival,inAisle){
  const {seeded}=HouseKit;
  const periodPerTrip=7.2,seatSeconds=1.2;
  const clearance=.48;
  const wrap=(n,d)=>((n%d)+d)%d;
  const clock=()=>performance.timeOrigin/1000+performance.now()/1000;
  const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
  const angle=(a,b)=>Math.atan2(b.x-a.x,b.z-a.z);
  const radius=.188;
  const visitorSeats=new Set([...seats].sort((a,b)=>distance(a,arrival)-distance(b,arrival)).slice(0,2));
  const tracks=seats.filter(seat=>!visitorSeats.has(seat)).map(seat=>({seat,trip:null}));
  const spots=points.filter(p=>nav.clear(p.x,p.z,radius+.035));
  const nearby=(p,r)=>seats.filter(s=>distance(s,p)<r);
  const awayFromSeats=(a,b,neighbors,margin)=>neighbors.every(s=>nav.misses(a,b,s.x,s.z,margin+(s.benchRadius??.12)));
  const separate=(a,b)=>nav.corridorsClear(a.from,a.to,b.from,b.to,clearance);
  for(const track of tracks){
    const {seat}=track;
    const neighbors=nearby(seat,3).filter(s=>s!==seat);
    const clear=(from,to,margin)=>awayFromSeats(from,to,neighbors,margin);
    const start=(seat.id*47)%spots.length;
    nav.approach(seat,radius,entry=>{
      if(!clear(seat,entry,Math.min(radius,seat.benchRadius??radius))||!clear(entry,entry,radius))return false;
      for(let i=0;i<spots.length;i++){
        const target=spots[(start+i)%spots.length],length=distance(entry,target);
        if(length<.72||length>1.66||!nav.segment(entry,target,radius)||!clear(entry,target,radius+.012))continue;
        track.trip={entry,target};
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
      track.trip={entry,target};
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
    if(inAisle(p)||floor.some(s=>distance(s,p)<.47)||nearby(p,.37).length||
      tracks.some(t=>t.trip&&(!nav.misses(t.trip.entry,t.trip.target,p.x,p.z,.46)||
        !nav.misses(t.seat,t.trip.entry,p.x,p.z,.36))))continue;
    floor.push({...p,yaw:angle(p,{x:-2.3,z:-1.61})});
  }
  // Keep the normal departure cadence. Extend a visit only when both its
  // walking path and its standing spaces can be shared with nearby trips.
  function itinerary(track,pause,lookout,target=track.trip.target){
    const {seat,trip:{entry}}=track,legs=[];
    let duration=0;
    function add(kind,from,to,seconds){
      legs.push({kind,from,to,heading:angle(from,to),start:duration,end:duration+seconds});
      duration+=seconds;
    }
    const walk=distance(entry,target)/(track.bar||pause<12 ? .73 : .53);
    add('rise',seat,entry,seatSeconds);
    add('walk',entry,target,walk);
    if(lookout){
      const amble=distance(target,lookout)/.34;
      add('pause',target,target,pause*.17);
      add('walk',target,lookout,amble);
      add('pause',lookout,lookout,pause*.22);
      add('walk',lookout,target,amble);
      add('pause',target,target,pause*.19);
      add('walk',target,lookout,amble);
      add('pause',lookout,lookout,pause*.27);
      add('walk',lookout,target,amble);
      add('pause',target,target,pause*.15);
    }else add('pause',target,target,pause);
    add('return',target,entry,walk);
    add('sit',entry,seat,seatSeconds);
    for(let i=1;i<legs.length-1;i++){
      const leg=legs[i];
      if(leg.kind!=='pause')continue;
      leg.heading=legs[i-1].heading;
      leg.facing=track.bar?angle(leg.from,track.bar.point):leg.heading+.8;
      leg.exitHeading=legs[i+1].heading;
    }
    return {entry,target,duration,legs};
  }
  function tripsOverlap(first,second){
    const raw=second.departure-first.departure;
    const offsets=[raw,raw-cycle,raw+cycle];
    for(const offset of offsets){
      if(offset>=first.trip.duration||offset+second.trip.duration<=0)continue;
      for(const a of first.trip.legs)for(const b of second.trip.legs){
        if(a.end<=b.start+offset||b.end+offset<=a.start)continue;
        if(!separate(a,b))return true;
      }
    }
    return false;
  }
  for(const track of tracks){
    if(track.trip)track.trip=itinerary(track,track.bar?.pause??2.7);
  }
  const otherTours=tripOrder.filter(Boolean);
  const venue=spots.filter(p=>!inAisle(p)&&!floor.some(s=>distance(s,p)<.51)&&!nearby(p,.42).length);
  const barLegs=barTracks.flatMap(t=>t.trip.legs);
  function safeLane(from,to,neighbors){
    const lane={from,to};
    return nav.segment(from,to,radius)&&awayFromSeats(from,to,neighbors,radius+.015)&&
      floor.every(p=>nav.misses(from,to,p.x,p.z,.46))&&barLegs.every(leg=>separate(lane,leg));
  }
  function planVisit(track){
    if(track.nearBar)return;
    const base=track.trip,{entry,target}=base;
    const seatsNearEntry=nearby(entry,3).filter(seat=>seat!==track.seat);
    const otherStops=venue.filter(point=>{
      const length=distance(entry,point);
      return length>=.85&&length<=2.2&&distance(point,target)>.27&&safeLane(entry,point,seatsNearEntry);
    });
    const stops=inAisle(target)?otherStops.slice(0,8):[target,...otherStops.slice(0,7)];
    const variants=stops.map(stop=>{
      const seatsNearStop=nearby(stop,2);
      const lookouts=venue.filter(point=>{
        const length=distance(stop,point);
        return length>=.52&&length<=1.28&&safeLane(stop,point,seatsNearStop);
      }).slice(0,4);
      return {stop,lookouts};
    });
    const durations=[148+track.seat.id%26,116+track.seat.id%20,84+track.seat.id%14,57+track.seat.id%10,33];
    for(const pause of durations){
      for(const {stop,lookouts} of variants){
        for(const lookout of [...lookouts,null]){
          track.trip=itinerary(track,pause,lookout,stop);
          if(otherTours.every(other=>other===track||!tripsOverlap(track,other)))return;
        }
      }
    }
    track.trip=base;
  }
  for(const track of otherTours)planVisit(track);
  // Standing guests stretch their legs near the edge of the crowd as well.
  const seatLegs=tracks.flatMap(t=>t.trip?.legs??[]);
  const floorLanes=[];
  for(const [index,place] of floor.entries()){
    const nearbySeats=nearby(place,2);
    const end=venue.find(point=>{
      const length=distance(place,point),lane={from:place,to:point};
      return length>=.57&&length<=1.13&&nav.segment(place,point,radius)&&
        awayFromSeats(place,point,nearbySeats,radius+.02)&&
        floor.every(other=>other===place||nav.misses(place,point,other.x,other.z,.46))&&
        floorLanes.every(other=>separate(lane,other))&&seatLegs.every(leg=>separate(lane,leg));
    });
    if(!end)continue;
    floorLanes.push({from:place,to:end});
    place.stroll={end,heading:angle(place,end),seconds:distance(place,end)/.40,offset:6.27*index,
      interval:17+index%7*2};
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
