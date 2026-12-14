/* Nearby Amin GPS map */
let nearbyMapInstance=null,nearbyCustomerMarker=null,nearbyWatchId=null,nearbyAminMarkers=[],nearbyMapResizeObserver=null;
const nearbyGeoCacheKey="myamin_nearby_geocodes_v1";
let aminGpsWatchId=null,aminGpsLastSavedAt=0;
async function stopAminGpsSharing(){
 const status=$("aminGpsShareStatus");
 if(aminGpsWatchId!==null&&navigator.geolocation?.clearWatch){navigator.geolocation.clearWatch(aminGpsWatchId);aminGpsWatchId=null;}
 try{const client=window.myAminSupabase;const {data:{user},error:userError}=await client.auth.getUser();if(userError)throw userError;if(!user)throw new Error("Please sign in again.");const {error}=await client.from("amin_profiles").update({location_lat:null,location_lng:null,location_shared_at:null,updated_at:new Date().toISOString()}).eq("user_id",user.id).eq("approval_status","approved");if(error)throw error;if(status)status.textContent="Live GPS sharing stopped. Your exact shared coordinates have been cleared.";await loadAmins();}catch(e){if(status)status.textContent="Could not stop GPS sharing: "+(e.message||"Error");}
}
async function shareAminGpsLocation(){
 const status=$("aminGpsShareStatus");const say=t=>{if(status)status.textContent=t;};
 try{
  const client=window.myAminSupabase;if(!client)throw new Error("Supabase is not connected.");
  const {data:{user},error:userError}=await client.auth.getUser();if(userError)throw userError;if(!user)throw new Error("Please sign in to your Amin account.");
  if(!read(DB.aminProfile,null))throw new Error("Amin account profile not found.");
  if(!navigator.geolocation)throw new Error("This browser does not support GPS.");
  if(aminGpsWatchId!==null)navigator.geolocation.clearWatch(aminGpsWatchId);
  aminGpsLastSavedAt=0;say("Requesting permission. Live GPS sharing starts only while this page stays open…");
  aminGpsWatchId=navigator.geolocation.watchPosition(async pos=>{
   if(Date.now()-aminGpsLastSavedAt<10000)return;
   aminGpsLastSavedAt=Date.now();
   try{
    const {data,error}=await client.from("amin_profiles").update({location_lat:pos.coords.latitude,location_lng:pos.coords.longitude,location_shared_at:new Date().toISOString(),updated_at:new Date().toISOString()}).eq("user_id",user.id).eq("approval_status","approved").select("profile_uid").maybeSingle();
    if(error)throw error;if(!data)throw new Error("Only approved Amin profiles can share GPS.");
    say("Live GPS sharing is ON. Your location refreshes while this page stays open. Tap Stop GPS Sharing to turn it off.");
   }catch(e){say("GPS update failed: "+(e.message||"Unknown error"));}
  },err=>say(err.code===1?"GPS permission denied. Allow location access in Safari settings.":err.code===2?"GPS unavailable. Check Location Services and try outdoors.":"GPS timed out. Keep the Amin account open and retry."),{enableHighAccuracy:true,timeout:30000,maximumAge:5000});
 }catch(e){say(e.message||"GPS could not be shared.");}
}
function nearbySetStatus(message){const el=$("nearbyStatus");if(el)el.textContent=message;}
function nearbyAminIcon(){return L.divIcon({className:"",html:'<div class="nearby-pin"></div>',iconSize:[20,20],iconAnchor:[10,19]});}
function nearbyCustomerIcon(){return L.divIcon({className:"",html:'<div class="nearby-customer-pin"></div>',iconSize:[24,24],iconAnchor:[12,12]});}
function loadNearbyMapLibrary(){
 if(window.L&&typeof window.L.map==="function")return Promise.resolve(true);
 if(window.__myaminLeafletLoadPromise)return window.__myaminLeafletLoadPromise;
 const cssUrls=["https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.css","https://unpkg.com/leaflet@1.9.4/dist/leaflet.css","https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.css"];
 const jsUrls=["https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js","https://unpkg.com/leaflet@1.9.4/dist/leaflet.js","https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.js"];
 if(!document.querySelector('link[data-myamin-leaflet-css="1"]')){
  const link=document.createElement("link");link.rel="stylesheet";link.href=cssUrls[0];link.dataset.myaminLeafletCss="1";link.onerror=()=>link.remove();document.head.appendChild(link);
 }
 const loadScript=url=>new Promise(resolve=>{
  const script=document.createElement("script");let settled=false;
  const finish=ok=>{if(settled)return;settled=true;window.clearTimeout(timer);if(!ok)script.remove();resolve(!!ok&&!!window.L&&typeof window.L.map==="function");};
  const timer=window.setTimeout(()=>finish(false),6000);
  script.src=url;script.async=true;script.crossOrigin="anonymous";script.onload=()=>finish(true);script.onerror=()=>finish(false);document.head.appendChild(script);
 });
 window.__myaminLeafletLoadPromise=(async()=>{for(const url of jsUrls){if(await loadScript(url))return true;}return !!(window.L&&typeof window.L.map==="function");})().catch(()=>false);
 return window.__myaminLeafletLoadPromise;
}
function renderNearbyFallbackMap(lat=null,lng=null){
 const el=$("nearbyMap");if(!el)return;
 if(nearbyMapInstance){try{nearbyMapInstance.remove();}catch(e){}nearbyMapInstance=null;nearbyAminMarkers=[];nearbyCustomerMarker=null;}
 el.innerHTML='<div style="height:100%;min-height:330px;display:grid;place-items:center;padding:24px;text-align:center;color:#52675c;background:#e8efe9;border-radius:18px">Interactive Leaflet map could not load. Check your internet connection and tap “Use my live location” to retry.</div>';
 window.__myaminMapFallbackActive=true;
}
function initNearbyMap(){
 const mapElement=$("nearbyMap");
 if(!mapElement){nearbySetStatus("Map container is missing. Reload MyAmin.in and try again.");return false;}
 if(!window.L){
  // Do not use a static iframe: it cannot show both blue and red pins.
  if(!mapElement.dataset.leafletLoading)mapElement.innerHTML='<div style="height:100%;min-height:330px;display:grid;place-items:center;padding:24px;text-align:center;color:#52675c">Loading interactive Leaflet map…</div>';
  mapElement.dataset.leafletLoading="1";
  nearbySetStatus("Showing the map while the Leaflet engine loads…");
  const leafletPromise=window.__myaminLeafletLoadPromise||loadNearbyMapLibrary();
  window.__myaminLeafletLoadPromise=leafletPromise;
  let leafletSettled=false;
  const leafletHardTimeout=window.setTimeout(()=>{
   if(leafletSettled||window.L)return;
   leafletSettled=true;
   if(window.__myaminLeafletLoadPromise===leafletPromise)window.__myaminLeafletLoadPromise=null;
   renderNearbyFallbackMap();
   nearbySetStatus("Map engine did not respond. Check your connection, then tap Use my live location to retry. Approved Amin profiles remain listed below.");
  },22000);
  leafletPromise.then(ok=>{
   if(leafletSettled)return;
   leafletSettled=true;
   window.clearTimeout(leafletHardTimeout);
   if(window.__myaminLeafletLoadPromise===leafletPromise)window.__myaminLeafletLoadPromise=null;
   if(!ok||!window.L){
    renderNearbyFallbackMap();
    nearbySetStatus("Leaflet map could not load from the map servers. Check your connection and tap Use my live location to retry. Amin profiles remain listed below.");
    if($("nearby")?.classList.contains("active"))refreshNearbyAmins(window.nearbyLastCustomerPosition?.[0]??null,window.nearbyLastCustomerPosition?.[1]??null);
    return;
   }
   if($("nearby")?.classList.contains("active")){
    initNearbyMap();
    const point=nearbyCustomerMarker?.getLatLng?.();
    refreshNearbyAmins(point?.lat??null,point?.lng??null);
   }
  }).catch(()=>{
   if(leafletSettled)return;
   leafletSettled=true;
   window.clearTimeout(leafletHardTimeout);
   if(window.__myaminLeafletLoadPromise===leafletPromise)window.__myaminLeafletLoadPromise=null;
   renderNearbyFallbackMap();
   nearbySetStatus("Map engine failed to start. Check your connection and tap Use my live location to retry.");
  });
  return false;
 }
 if(!nearbyMapInstance){
  if(window.__myaminMapFallbackActive){mapElement.innerHTML="";delete mapElement.dataset.mapFallbackSrc;window.__myaminMapFallbackActive=false;}
  const initialCenter=window.nearbyLastCustomerPosition||[25.4139,86.1349];
  nearbyMapInstance=L.map(mapElement,{preferCanvas:true,zoomControl:true,scrollWheelZoom:false}).setView(initialCenter,window.nearbyLastCustomerPosition?13:9);
  if(window.nearbyLastCustomerPosition){nearbyCustomerMarker=L.marker(initialCenter,{icon:nearbyCustomerIcon(),title:"Your live location",zIndexOffset:1000}).addTo(nearbyMapInstance).bindPopup("<strong>Your live location</strong><br>Red marker");}
  window.__myaminNearbyMapReady=true;
  let primaryLoaded=false,hotAdded=false;
  const osm=L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:19,attribution:"&copy; OpenStreetMap contributors",crossOrigin:true});
  const hot=L.tileLayer("https://tile.openstreetmap.fr/hot/{z}/{x}/{y}.png",{maxZoom:19,attribution:"&copy; OpenStreetMap contributors",crossOrigin:true});
  const addHotFallback=()=>{if(hotAdded)return;hotAdded=true;hot.addTo(nearbyMapInstance);};
  osm.on("tileload",()=>{primaryLoaded=true;});
  osm.on("tileerror",addHotFallback);
  hot.on("tileload",()=>{primaryLoaded=true;});
  hot.on("tileerror",()=>{const p=nearbyCustomerMarker?.getLatLng?.();renderNearbyFallbackMap(p?.lat??null,p?.lng??null);nearbySetStatus("Map tiles are blocked on this network; the interactive backup map is active.");});
  osm.addTo(nearbyMapInstance);
  window.setTimeout(()=>{if(!primaryLoaded)addHotFallback();},8000);
  nearbyMapInstance.on("load",()=>nearbyMapInstance.invalidateSize({pan:false}));
 }
 if(!nearbyMapResizeObserver&&"ResizeObserver" in window){
  nearbyMapResizeObserver=new ResizeObserver(()=>{if(nearbyMapInstance)nearbyMapInstance.invalidateSize({pan:false});});
  nearbyMapResizeObserver.observe(mapElement);
 }
 [0,180,500,1000].forEach(delay=>window.setTimeout(()=>{if(nearbyMapInstance)nearbyMapInstance.invalidateSize({pan:false});},delay));
 return true;
}
function stopNearbyLocation(){
 if(nearbyWatchId!==null&&navigator.geolocation?.clearWatch){navigator.geolocation.clearWatch(nearbyWatchId);nearbyWatchId=null;}
 nearbySetStatus(currentLang==="hi"?"लाइव लोकेशन बंद कर दी गई है।":"Live location tracking has been stopped.");
}
window.addEventListener("pagehide",stopNearbyLocation);
function startNearbyMap(){
 window.__myaminMapStartRequested=true;
 if(!window.isSecureContext){nearbySetStatus("GPS requires HTTPS. Open https://myamin.in directly in Safari.");return;}
 // Start geolocation in the original tap handler before any async wait; iOS Safari may block permission prompts after a delayed call.
 initNearbyMap();
 if(!window.__myaminNearbyAminRefreshTimer){
  window.__myaminNearbyAminRefreshTimer=window.setInterval(()=>{
   if(document.getElementById("nearby")?.classList.contains("active")){
    const p=window.nearbyLastCustomerPosition;
    refreshNearbyAmins(p?.[0]??null,p?.[1]??null);
   }
  },30000);
 }
 // Load the public directory independently from GPS so users can still see approved Amin profiles.
 refreshNearbyAmins(window.nearbyLastCustomerPosition?.[0]??null,window.nearbyLastCustomerPosition?.[1]??null);
 if(!navigator.geolocation){
  nearbySetStatus("This browser does not provide GPS. Approved Amin profiles are still listed below.");
  return;
 }
 const applyPosition=pos=>{
  const lat=Number(pos?.coords?.latitude),lng=Number(pos?.coords?.longitude);
  if(!Number.isFinite(lat)||!Number.isFinite(lng))return;
  const old=window.nearbyLastCustomerPosition;
  window.nearbyLastCustomerPosition=[lat,lng];
  if(window.L&&nearbyMapInstance){
   if(nearbyCustomerMarker){
    nearbyCustomerMarker.setLatLng([lat,lng]);
   }else{
    nearbyCustomerMarker=L.marker([lat,lng],{icon:nearbyCustomerIcon(),title:"Your live location",zIndexOffset:1000}).addTo(nearbyMapInstance);
   }
   nearbyCustomerMarker.bindPopup("<strong>Your live location</strong><br>Red marker");
   if(!old)nearbyMapInstance.setView([lat,lng],15);
   else{
    const moved=Math.hypot((lat-old[0])*111,(lng-old[1])*111*Math.cos(lat*Math.PI/180));
    if(moved>0.1)nearbyMapInstance.panTo([lat,lng],{animate:true,duration:0.4});
   }
  }else{
   nearbySetStatus("GPS detected. Waiting for the interactive map to finish loading…");
  }
  const accuracy=Number(pos?.coords?.accuracy);
  nearbySetStatus("Live location detected ✓ Red pin updated"+(Number.isFinite(accuracy)?" · accuracy about "+Math.round(accuracy)+" m":"")+". Loading nearby approved Amin profiles…");
  const now=Date.now();
  if(!window.__myaminNearbyLastDirectoryRefresh||now-window.__myaminNearbyLastDirectoryRefresh>20000){
   window.__myaminNearbyLastDirectoryRefresh=now;
   refreshNearbyAmins(lat,lng);
  }
 };
 const showGeoError=err=>{
  if(err?.code===1){
   nearbySetStatus("Location permission is blocked. On iPad: Settings → Privacy & Security → Location Services → Safari Websites → While Using the App. Then allow location for myamin.in and tap Use my live location again. Approved Amin profiles remain listed below.");
  }else if(!window.nearbyLastCustomerPosition){
   nearbySetStatus("Waiting for device location… Keep Safari open, turn on Wi‑Fi and Location Services, and allow the location request. Approved Amin profiles remain listed below.");
  }
 };
 nearbySetStatus("Requesting live location from your iPad… Keep Safari open and tap Allow if asked.");
 // Start continuous tracking immediately. Previously watchPosition started only after
 // getCurrentPosition succeeded, so a slow first GPS fix could prevent live tracking entirely.
 if(nearbyWatchId===null&&navigator.geolocation.watchPosition){
  nearbyWatchId=navigator.geolocation.watchPosition(applyPosition,showGeoError,{
   enableHighAccuracy:true,maximumAge:10000,timeout:60000
  });
 }
 // Also request a one-time position to get the first blue pin as quickly as possible.
 navigator.geolocation.getCurrentPosition(applyPosition,err=>{
  showGeoError(err);
  if(err?.code!==1&&!window.nearbyLastCustomerPosition){
   navigator.geolocation.getCurrentPosition(applyPosition,showGeoError,{
    enableHighAccuracy:false,maximumAge:60000,timeout:30000
   });
  }
 },{enableHighAccuracy:true,maximumAge:10000,timeout:20000});
}
async function nearbyGeocodeAmin(a){
 if(a.locationSharedAt&&Date.now()-Date.parse(a.locationSharedAt)<90000&&a.latitude!==null&&a.latitude!==undefined&&a.longitude!==null&&a.longitude!==undefined&&Number.isFinite(Number(a.latitude))&&Number.isFinite(Number(a.longitude)))return [Number(a.latitude),Number(a.longitude)];
 const place=[a.place,a.district,a.state,"India"].filter(Boolean).join(", ");
 if(!place||place==="India")return null;
 let cache={};try{cache=JSON.parse(localStorage.getItem(nearbyGeoCacheKey)||"{}");}catch(e){}
 if(cache[place])return cache[place];
 // Resolve the Amin village first, then fall back to district/state if geocoding fails.
 const queries=[place,[a.district,a.state,"India"].filter(Boolean).join(", "),[a.state,"India"].filter(Boolean).join(", ")].filter((v,i,arr)=>v&&arr.indexOf(v)===i);
 for(const query of queries){
  try{
   const controller=new AbortController();const timeout=window.setTimeout(()=>controller.abort(),5000);const response=await fetch("https://nominatim.openstreetmap.org/search?format=json&limit=1&q="+encodeURIComponent(query),{headers:{Accept:"application/json"},signal:controller.signal});window.clearTimeout(timeout);
   if(!response.ok)continue;const data=await response.json();if(!data.length)continue;
   const point=[Number(data[0].lat),Number(data[0].lon)];
   if(!point.every(Number.isFinite))continue;
   cache[place]=point;localStorage.setItem(nearbyGeoCacheKey,JSON.stringify(cache));return point;
  }catch(e){}
 }
 if(String(a.district||"").trim().toLowerCase()==="begusarai"&&String(a.state||"").trim().toLowerCase()==="bihar")return [25.4139,86.1349];
 return null;
}
async function refreshNearbyAmins(userLat=null,userLng=null,searchOptions={}){
 const mapReady=initNearbyMap();
 if(window.L&&nearbyMapInstance){nearbyAminMarkers.forEach(m=>nearbyMapInstance.removeLayer(m));}
 nearbyAminMarkers=[];
 const list=$("nearbyAminList");
 if(list)list.innerHTML='<div class="nearby-card" role="status">Loading approved Amin profiles from Supabase…</div>';
 try{
  const client=await waitForMyAminSupabase();if(!client)throw new Error("Supabase connection did not initialize. Refresh the page and try again.");
  const {data,error}=await client.rpc("get_public_amin_directory");if(error)throw error;
  const records=(data||[]).map(a=>({
   profileId:a.profile_uid,name:a.display_name,phone:a.phone,whatsapp:a.whatsapp,
   state:a.state,district:a.district,place:a.place,description:a.experience,
   services:a.services||[],photo:a.photo_path,latitude:a.location_lat,longitude:a.location_lng,
   locationSharedAt:a.location_shared_at,rating:Number(a.rating)||0,reviewCount:Number(a.review_count)||0
  }));
  if(!records.length){if(list)list.innerHTML='<div class="nearby-card"><strong>No approved Amin profiles yet.</strong><small>Only approved and active Amin profiles appear here. New registrations must be approved by Admin first.</small></div>';nearbySetStatus("No approved and active Amin profiles are available yet.");return;}
  const found=await Promise.all(records.map(async a=>{
   const exact=!!a.locationSharedAt&&Date.now()-Date.parse(a.locationSharedAt)<90000&&a.latitude!==null&&a.latitude!==undefined&&a.longitude!==null&&a.longitude!==undefined&&Number.isFinite(Number(a.latitude))&&Number.isFinite(Number(a.longitude));
   let point=exact?[Number(a.latitude),Number(a.longitude)]:await nearbyGeocodeAmin(a);
   if(point&&!point.every(Number.isFinite))point=null;
   return {a,point,hasExactGps:exact,distance:Infinity};
  }));
  if(userLat!==null&&userLng!==null){
   const rad=v=>v*Math.PI/180;
   found.forEach(x=>{if(!x.point)return;const dl=rad(x.point[0]-userLat),dn=rad(x.point[1]-userLng),q=Math.sin(dl/2)**2+Math.cos(rad(userLat))*Math.cos(rad(x.point[0]))*Math.sin(dn/2)**2;x.distance=6371*2*Math.atan2(Math.sqrt(q),Math.sqrt(1-q));});
   found.sort((a,b)=>(a.distance??Infinity)-(b.distance??Infinity));
  }
  let visible=found;
  if(searchOptions?.filterNearby){
   const normalize=value=>String(value||"").normalize("NFKD").replace(/[\\u0300-\\u036f]/g,"").toLowerCase().replace(/[^a-z0-9\\s]/g," ").replace(/\\s+/g," ").trim();
   const query=normalize(searchOptions.query||"");
   const tokens=query.split(" ").filter(Boolean);
   visible=found.filter(x=>{
    const registered=normalize([x.a.place,x.a.district,x.a.state].filter(Boolean).join(" "));
    const exactArea=tokens.length>0&&tokens.every(token=>registered.includes(token));
    return exactArea||(Number.isFinite(x.distance)&&x.distance<=100);
   });
  }
  if(window.L&&nearbyMapInstance){
   visible.forEach(x=>{
    if(!x.point)return;
    const marker=L.marker(x.point,{icon:nearbyAminIcon()}).addTo(nearbyMapInstance)
     .bindPopup("<strong>"+safe(x.a.name)+"</strong><br><small>Profile ID: "+safe(x.a.profileId)+"</small><br>"+safe([x.a.place,x.a.district,x.a.state].filter(Boolean).join(", "))+"<br><small>"+(x.hasExactGps?"Amin voluntarily shared GPS":"Approximate registered area")+"</small>");
    nearbyAminMarkers.push(marker);
   });
  }
  const ratingOrder=[...visible].filter(x=>x.a.reviewCount>0).sort((a,b)=>b.a.rating-a.a.rating||b.a.reviewCount-a.a.reviewCount);
  if(list)list.innerHTML=visible.map(x=>{
   const id=safe(x.a.profileId),rank=x.a.reviewCount?"Rating rank #"+(ratingOrder.findIndex(y=>y.a.profileId===x.a.profileId)+1):"Not ranked yet";
   const phone=String(x.a.phone||"").replace(/[^0-9+]/g,""),wa=String(x.a.whatsapp||x.a.phone||"").replace(/[^0-9]/g,"");
   const distance=Number.isFinite(x.distance)?x.distance.toFixed(1)+" km away":x.hasExactGps?"GPS shared":"Approximate registered area";
   return '<div class="nearby-card"><strong>'+safe(x.a.name)+'</strong><small>Profile ID: '+id+'</small><small>★ '+(x.a.reviewCount?x.a.rating+"/5 · "+x.a.reviewCount+" review(s)":"No ratings yet")+' · '+rank+'</small><small>'+safe([x.a.place,x.a.district,x.a.state].filter(Boolean).join(", "))+' · '+distance+'</small><div class="amin-action-row"><button class="btn btn-outline btn-small" type="button" onclick="openDirectoryAminProfile(\\''+id+'\\')">View profile</button><button class="btn btn-green btn-small" type="button" onclick="prefillBooking(\\''+id+'\\')">Book</button>'+(phone?'<a class="btn btn-outline btn-small" href="tel:'+phone+'">Call</a>':"")+(wa?'<a class="btn btn-outline btn-small" target="_blank" rel="noopener" href="https://wa.me/'+wa+'">WhatsApp</a>':"")+'</div></div>';
  }).join("")||(searchOptions?.filterNearby?'<div class="nearby-card"><strong>No approved Amin found near this location.</strong><small>Try a nearby village, town, district or PIN code. Results include exact registered-area matches and approximate locations within 100 km.</small></div>':'<div class="nearby-card"><strong>Could not locate Amin areas.</strong><small>Profiles need a recognizable village/city and district so the map can estimate their area.</small></div>');
  if(window.L&&nearbyMapInstance){
   const points=visible.filter(x=>x.point).map(x=>x.point);
   const liveUserPoint=(userLat!==null&&userLng!==null)?[Number(userLat),Number(userLng)]:(Array.isArray(window.nearbyLastCustomerPosition)?window.nearbyLastCustomerPosition:null);
   if(liveUserPoint&&liveUserPoint.every(Number.isFinite)){
    if(!nearbyCustomerMarker)nearbyCustomerMarker=L.marker(liveUserPoint,{icon:nearbyCustomerIcon(),title:searchOptions?.filterNearby?"Selected search location":"Your live location",zIndexOffset:1000}).addTo(nearbyMapInstance);
    else nearbyCustomerMarker.setLatLng(liveUserPoint);
    nearbyCustomerMarker.bindPopup(searchOptions?.filterNearby?"<strong>Selected search location</strong><br>Red marker":"<strong>Your live location</strong><br>Red marker");
    const bounds=L.latLngBounds([liveUserPoint,...points]);nearbyMapInstance.fitBounds(bounds.pad(.18),{maxZoom:13});
   }else if(points.length){nearbyMapInstance.fitBounds(L.latLngBounds(points).pad(.2),{maxZoom:13});}
  }
  if(!window.L&&!mapReady)nearbySetStatus("Amin profiles loaded, but the Leaflet map engine is still loading. Tap Use my live location to retry the map.");
  else if(searchOptions?.filterNearby)nearbySetStatus("Showing "+visible.length+" nearby / matching Amin profile(s) out of "+records.length+" approved profiles. Profile IDs are shown on every card. Approximate areas are not live GPS.");
  else nearbySetStatus("Showing "+visible.length+" of "+records.length+" approved and active Amin profile(s). Blue pins show GPS only when an Amin has shared it; otherwise they show an approximate registered area.");
 }catch(error){
  if(list)list.innerHTML='<div class="nearby-card"><strong>Nearby Amin list could not load.</strong><small>'+safe(error.message||"Please check your connection and try again.")+'</small></div>';
  nearbySetStatus("Nearby Amin search failed: "+(error.message||"Please try again."));console.error("Nearby Amin search:",error);
 }
}

function publicSocialLink(url,label,allowedHosts){
 try{const parsed=new URL(String(url||""));if(parsed.protocol!=="https:"||!allowedHosts.includes(parsed.hostname.toLowerCase()))return "";return '<a class="btn btn-outline" href="'+safe(parsed.href)+'" target="_blank" rel="noopener noreferrer">'+label+'</a>';}catch(e){return "";}
}
async function openDirectoryAminProfile(profileId){
 const box=$("publicAminProfileContent");if(!box)return;
 go("publicAminProfile");box.innerHTML='<div class="list-item">Loading Amin profile…</div>';
 try{
  const client=window.myAminSupabase;if(!client)throw new Error("Secure profile connection is not ready.");
  const {data:a,error}=await client.rpc("get_public_amin_profile",{p_profile_uid:String(profileId)});
  if(error)throw error;if(!a)throw new Error("Approved Amin profile not found.");
  const reviews=Array.isArray(a.reviews)?a.reviews:[];
  const avg=Number(a.review_count)>0?Number(a.rating).toFixed(1):"No ratings";
  const photo=a.photo_path?'<img src="'+safe(a.photo_path)+'" alt="Amin profile photo" style="width:104px;height:104px;object-fit:cover;border-radius:50%">':"";
  const phone=String(a.phone||"").replace(/[^0-9+]/g,""),wa=String(a.whatsapp||a.phone||"").replace(/[^0-9]/g,"");
  const services=Array.isArray(a.services)?a.services:[];
  const socials=[
   publicSocialLink(a.instagram_url,"Instagram",["instagram.com","www.instagram.com"]),
   publicSocialLink(a.facebook_url,"Facebook",["facebook.com","www.facebook.com","m.facebook.com"]),
   publicSocialLink(a.youtube_url,"YouTube",["youtube.com","www.youtube.com","youtu.be"])
  ].filter(Boolean).join("");
  box.innerHTML='<article class="list-item">'+photo+'<h2>'+safe(a.display_name||"Amin")+'</h2><p>★ '+avg+(Number(a.review_count)>0?' / 5 · '+Number(a.review_count)+' reviews':'')+'</p><p><strong>Profile ID:</strong> '+safe(a.profile_uid)+'</p><p>📍 '+safe([a.place,a.district,a.state].filter(Boolean).join(", "))+'</p><p>'+safe(a.experience||"Description not provided.")+'</p>'+(services.length?'<p><strong>Services:</strong> '+services.map(safe).join(", ")+'</p>':"")+'<div class="amin-action-row">'+(phone?'<a class="btn btn-outline" href="tel:'+phone+'">Call Amin</a>':'<span>Phone number not provided</span>')+(wa?'<a class="btn btn-outline" target="_blank" rel="noopener" href="https://wa.me/'+wa+'">WhatsApp</a>':"")+'<button class="btn btn-green" type="button" onclick="prefillBooking(\''+safe(a.profile_uid)+'\')">Book this Amin</button></div>'+(socials?'<div class="amin-action-row">'+socials+'</div>':"")+'<h3>Customer reviews</h3>'+(reviews.length?reviews.map(r=>'<div class="nearby-card">★ '+safe(r.rating)+'/5 '+safe(r.review||"")+'</div>').join(""):'<p>No customer reviews yet.</p>')+'</article>';
 }catch(e){box.innerHTML='<div class="list-item">'+safe(e.message||"Could not load Amin profile.")+'</div>';}
}

async function openQrAminProfile(){
 const id=new URLSearchParams(window.location.search).get("profile");if(!id)return;
 go("publicAminProfile");
 const box=$("publicAminProfileContent");
 box.innerHTML='<div class="list-item" role="status">Loading public Amin profile…</div>';
 try{
  const client=window.myAminSupabase;
  if(!client) throw new Error("Secure profile connection is not ready. Please refresh and try again.");
  const {data:amin,error}=await client.rpc("get_public_amin_profile",{p_profile_uid:id});
   if(error) throw error;
   if(!amin){
   box.innerHTML='<div class="list-item"><strong>Profile not found or not yet approved.</strong><p>This public profile QR works only after the Amin profile has been saved in MyAmin.in and approved by Admin.</p><p>Profile ID: '+safe(id)+'</p></div>';
   return;
  }
  const services=Array.isArray(amin.services)?amin.services:[];
   const photo=amin.photo_path?'<img src="'+safe(amin.photo_path)+'" alt="Amin profile photo" style="width:92px;height:92px;object-fit:cover;border-radius:50%">':'';
   const upi=amin.upi_id?'<p><strong>UPI ID:</strong> '+safe(amin.upi_id)+'</p><a class="btn btn-green" href="upi://pay?pa='+encodeURIComponent(amin.upi_id)+'&pn='+encodeURIComponent(amin.display_name||"Amin")+'&cu=INR">Pay Now</a>':'';
   const qr=amin.upi_qr_path?'<p><img src="'+safe(amin.upi_qr_path)+'" alt="Amin payment QR" style="width:140px;height:140px;object-fit:contain;background:#fff;padding:6px;border-radius:8px"></p>':'';
   const socials=[publicSocialLink(amin.instagram_url,"Instagram",["instagram.com","www.instagram.com"]),publicSocialLink(amin.facebook_url,"Facebook",["facebook.com","www.facebook.com","m.facebook.com"]),publicSocialLink(amin.youtube_url,"YouTube",["youtube.com","www.youtube.com","youtu.be"])].filter(Boolean).join("");
   box.innerHTML='<div class="list-item">'+photo+'<h3>'+safe(amin.display_name)+'</h3><p><strong>Profile ID:</strong> '+safe(amin.profile_uid)+'<br>📍 '+safe([amin.place,amin.district,amin.state].filter(Boolean).join(", "))+'<br>☎ '+safe(amin.phone||"Not provided")+'<br>'+safe(amin.experience||"Land service professional")+'</p>'+(services.length?'<p><strong>Services:</strong> '+services.map(safe).join(", ")+'</p>':'')+upi+qr+(socials?'<div class="amin-action-row">'+socials+'</div>':'')+'</div>';
  }catch(error){
  console.error("Public Amin profile load failed",error);
  box.innerHTML='<div class="list-item"><strong>Could not load this Amin profile.</strong><p>Please check your internet connection and scan again.</p><p>Profile ID: '+safe(id)+'</p></div>';
 }
}

const nearbySearchInput=$("nearbyLocationQuery");if(nearbySearchInput)nearbySearchInput.addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();searchNearbyLocation();}});
// QR profile loading is started after the secure Supabase client initializes.

async function downloadAminIdCard(){
 const preview=$("idPreview");if(!preview||preview.style.display==="none")return;
 if(typeof html2canvas!=="function"){toast("Card image tool is still loading. Please try again.");return;}
 const button=$("downloadAminCard");button.disabled=true;
 preview.classList.add("id-card-export-mode");
 try{
  const cards=Array.from(preview.querySelectorAll(".id-card-front,.id-card-back"));
  if(cards.length!==2)throw new Error("Both card sides are required");
  await Promise.all(Array.from(preview.querySelectorAll("img")).map(img=>img.decode?img.decode().catch(()=>{}):Promise.resolve()));
  if(document.fonts?.ready)await document.fonts.ready;
  const scale=300/96;
  const shots=[];
  for(const card of cards){
   shots.push(await html2canvas(card,{scale,backgroundColor:"#ffffff",useCORS:true,allowTaint:false,logging:false}));
  }
  const cardW=Math.round(85.6/25.4*300),cardH=Math.round(54/25.4*300),gap=Math.round(3/25.4*300);
  const canvas=document.createElement("canvas");canvas.width=cardW*2+gap;canvas.height=cardH;
  const ctx=canvas.getContext("2d");ctx.fillStyle="#ffffff";ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.drawImage(shots[0],0,0,cardW,cardH);
  ctx.drawImage(shots[1],cardW+gap,0,cardW,cardH);
  const blob=await new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error("PNG export failed")),"image/png"));
  const url=URL.createObjectURL(blob);const link=document.createElement("a");
  link.download="My-Amin-ID-"+(window.generatedAminCard?.id||"Card")+".png";link.href=url;link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1500);
  toast("CR80 landscape ID card downloaded at 300 DPI. Print at 100% / Actual Size.");
 }catch(err){console.error("ID card export failed",err);toast("Could not download the card. Try Print / Save PDF.");}
 finally{preview.classList.remove("id-card-export-mode");button.disabled=false;}
}
$("downloadAminCard").addEventListener("click",downloadAminIdCard);

/* Initialize saved language after all page features are ready */
applyLanguage(currentLang);
