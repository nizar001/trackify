import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js";
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js";
import { getDatabase, ref, set, get, update, push, onValue, serverTimestamp } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-database.js";

// 1) Ganti nilai ini dengan konfigurasi project Firebase milikmu.
const firebaseConfig = {
  apiKey: "GANTI_API_KEY",
  authDomain: "GANTI_PROJECT.firebaseapp.com",
  databaseURL: "https://GANTI_PROJECT-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "GANTI_PROJECT",
  appId: "GANTI_APP_ID"
};

const configured = !firebaseConfig.apiKey.startsWith("GANTI_");
const $ = (id) => document.getElementById(id);
const loginView=$("loginView"), appView=$("appView");
let auth, db, user, sessionId=null, sessionData=null, watchId=null, lastSaved=0, map=null, markers={};

if (configured) {
  const app=initializeApp(firebaseConfig); auth=getAuth(app); db=getDatabase(app);
  onAuthStateChanged(auth, async u => {
    user=u;
    $("account").textContent=u ? (u.displayName || u.email) : "Belum login";
    loginView.hidden=!!u; appView.hidden=!u;
    if(u){ const sid=new URLSearchParams(location.search).get("session"); if(sid){sessionId=sid; await joinSession(sid);} }
    else { stopWatching(); sessionId=null; }
  });
} else {
  $("loginBtn").textContent="Firebase belum dikonfigurasi";
  $("loginBtn").disabled=true;
  $("joinInfo").textContent="Lengkapi firebaseConfig di src/app.js terlebih dahulu.";
}

$("loginBtn").onclick=async()=>{try{await signInWithPopup(auth,new GoogleAuthProvider())}catch(e){alert("Login gagal: "+e.message)}};
$("logoutBtn").onclick=async()=>{stopWatching();await signOut(auth)};
$("createBtn").onclick=createSession;
$("joinBtn").onclick=()=>{const sid=new URLSearchParams(location.search).get("session"); if(!sid)return alert("Buka link undangan TRACKIFY terlebih dahulu.");joinSession(sid)};
$("copyBtn").onclick=async()=>{await navigator.clipboard.writeText($("inviteLink").value);$("copyBtn").textContent="Tersalin";setTimeout(()=>$("copyBtn").textContent="Salin",1500)};
$("startBtn").onclick=startWatching;
$("stopBtn").onclick=()=>{stopWatching();if(sessionId)update(ref(db,`sessions/${sessionId}/members/${user.uid}`),{sharing:false,lastSeen:Date.now()})};
$("endBtn").onclick=endSession;
$("historyBtn").onclick=loadHistory;

async function createSession(){
  if(!user)return;
  const sid=crypto.randomUUID().replaceAll("-","");
  const now=Date.now();
  await set(ref(db,`sessions/${sid}`),{
    ownerUid:user.uid,active:true,createdAt:now,
    members:{[user.uid]:{displayName:user.displayName||user.email,joinedAt:now,role:"owner",sharing:false}}
  });
  sessionId=sid; history.replaceState({}, "", `?session=${sid}`);
  $("inviteLink").value=`${location.origin}${location.pathname}?session=${sid}`;
  $("inviteBox").hidden=false; await subscribeSession();
}
async function joinSession(sid){
  if(!user)return;
  try{
    // Memasukkan akun sendiri sebagai anggota merupakan tindakan bergabung secara sadar.
    await set(ref(db,`sessions/${sid}/members/${user.uid}`),{
      displayName:user.displayName||user.email,joinedAt:Date.now(),role:"member",sharing:false
    });
    sessionId=sid; history.replaceState({}, "", `?session=${sid}`);
    $("joinInfo").textContent="Berhasil bergabung. Aktifkan lokasi jika siap berbagi.";
    await subscribeSession();
  }catch(e){$("joinInfo").textContent="Link tidak valid, sesi sudah berakhir, atau akses ditolak."}
}
async function subscribeSession(){
  onValue(ref(db,`sessions/${sessionId}`),snap=>{
    sessionData=snap.val();
    if(!sessionData){clearSessionUI();return}
    $("sessionEmpty").hidden=true;$("sessionPanel").hidden=false;
    $("sessionId").textContent="ID sesi: "+sessionId.slice(0,10)+"…";
    const members=Object.entries(sessionData.members||{});
    $("memberCount").textContent=`${members.length} / 2 anggota`;
    $("sessionStatus").textContent=sessionData.active?"Sesi aktif":"Sesi berakhir";
    $("sessionStatus").className="status "+(sessionData.active?"on":"");
    $("endBtn").hidden=sessionData.ownerUid!==user.uid;
    $("startBtn").disabled=!sessionData.active;
    renderPeople(members,sessionData.locations||{});
    renderMap(sessionData.locations||{});
  });
}
function clearSessionUI(){$("sessionPanel").hidden=true;$("sessionEmpty").hidden=false}
function renderPeople(members,locations){
  $("people").innerHTML="";
  members.forEach(([uid,m])=>{
    const loc=locations[uid];const div=document.createElement("div");div.className="person";
    const name=document.createElement("b");name.textContent=m.displayName||"Pengguna";
    const status=document.createElement("span");status.textContent=m.sharing&&loc?"Lokasi aktif • diperbarui "+new Date(loc.updatedAt).toLocaleTimeString("id-ID"):"Belum berbagi lokasi";
    div.append(name,status);$("people").append(div);
  });
}
function renderMap(locations){
  if(!window.L)return;
  if(!map){map=L.map("map").setView([-2.5,118],4);L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:19,attribution:"© OpenStreetMap"}).addTo(map)}
  const points=[];
  Object.entries(locations).forEach(([uid,loc])=>{
    if(typeof loc.lat!=="number"||typeof loc.lng!=="number")return;
    points.push([loc.lat,loc.lng]);
    const title=uid===user.uid?"Lokasi saya":"Lokasi anggota";
    if(markers[uid])markers[uid].setLatLng([loc.lat,loc.lng]);
    else markers[uid]=L.marker([loc.lat,loc.lng]).addTo(map).bindPopup(title);
  });
  if(points.length)map.fitBounds(points,{padding:[35,35],maxZoom:15});
  setTimeout(()=>map.invalidateSize(),100);
}
function startWatching(){
  if(!sessionId||!sessionData?.active)return alert("Belum ada sesi aktif.");
  if(!navigator.geolocation)return alert("Perangkat ini tidak mendukung GPS browser.");
  if(!confirm("Mulai berbagi lokasi sekarang? Anggota sesi dapat melihat posisi dan riwayat lokasi selama sesi aktif."))return;
  watchId=navigator.geolocation.watchPosition(async pos=>{
    const {latitude:lat,longitude:lng,accuracy}=pos.coords, now=Date.now();
    const loc={lat,lng,accuracy,updatedAt:now};
    await update(ref(db,`sessions/${sessionId}/locations/${user.uid}`),loc);
    await update(ref(db,`sessions/${sessionId}/members/${user.uid}`),{sharing:true,lastSeen:now});
    if(now-lastSaved>=60000){
      lastSaved=now;
      await set(push(ref(db,`privateHistory/${sessionId}/${user.uid}`)),loc);
    }
    $("startBtn").disabled=true;$("stopBtn").disabled=false;
  },err=>alert("Lokasi tidak tersedia: "+err.message),{enableHighAccuracy:true,maximumAge:5000,timeout:20000});
  $("startBtn").disabled=true;$("stopBtn").disabled=false;
}
function stopWatching(){
  if(watchId!==null){navigator.geolocation.clearWatch(watchId);watchId=null}
  $("startBtn").disabled=false;$("stopBtn").disabled=true;
}
async function endSession(){
  if(!sessionId||sessionData?.ownerUid!==user.uid)return;
  if(!confirm("Akhiri sesi untuk semua anggota?"))return;
  stopWatching();await update(ref(db,`sessions/${sessionId}`),{active:false,endedAt:Date.now()});
}
async function loadHistory(){
  if(!sessionId||!user)return;
  const from=$("dateFrom").value?new Date($("dateFrom").value+"T00:00:00").getTime():0;
  const to=$("dateTo").value?new Date($("dateTo").value+"T23:59:59").getTime():Date.now();
  const snap=await get(ref(db,`privateHistory/${sessionId}/${user.uid}`));
  const rows=Object.values(snap.val()||{}).filter(x=>x.updatedAt>=from&&x.updatedAt<=to).sort((a,b)=>b.updatedAt-a.updatedAt);
  $("historyList").innerHTML="";
  if(!rows.length){$("historyList").textContent="Tidak ada catatan pada rentang tanggal ini.";return}
  rows.slice(0,300).forEach(x=>{
    const row=document.createElement("div");row.className="history-item";
    const date=document.createElement("b");date.textContent=new Date(x.updatedAt).toLocaleString("id-ID");
    const coords=document.createElement("span");coords.textContent=`${x.lat.toFixed(5)}, ${x.lng.toFixed(5)}`;
    row.append(date,coords);$("historyList").append(row);
  });
}
if("serviceWorker" in navigator && location.protocol.startsWith("http")) navigator.serviceWorker.register("/sw.js").catch(()=>{});
