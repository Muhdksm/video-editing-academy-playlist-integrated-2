
// Ultra feature-rich script
const VIDEO_DATA_KEY = 've_ultra_videos'; // allow CSV import to add videos

// Remove DEFAULT_VIDEOS content if we're auto-loading playlist
let DEFAULT_VIDEOS = [];

// Auto-load YouTube playlist on page load
(async () => {
  const playlistId = 'PLGUzmQRdb8zEq9W-oYGt_H8DStNAcdabm';
  const API_KEY = 'AIzaSyCWbVN6icy91KMU6Cotb3jS5O7-KHXfW6U';
  const apiUrl = `https://www.googleapis.com/youtube/v3/playlistItems?part=snippet&maxResults=50&playlistId=${playlistId}&key=${API_KEY}`;
  
  try {
    const res = await fetch(apiUrl);
    const data = await res.json();
    if (data && data.items && data.items.length) {
      const loaded = data.items.map((item, i) => ({
        id: 'pl_' + Date.now() + '_' + i,
        yt: item.snippet.resourceId.videoId,
        title: item.snippet.title,
        level: 'All',
        mins: 5
      }));
      save(VIDEO_DATA_KEY, loaded);
      console.log(`Auto-loaded ${loaded.length} videos from playlist.`);
    } else {
      console.warn('Playlist empty or invalid ID.');
    }
  } catch (err) {
    console.error('Failed to fetch playlist videos on load:', err);
  }

  // Now that videos are loaded, render UI
  renderAll();
})();


const QUIZZES = [
  { id:'q1', q:'Which edit keeps later clips in sync?', choices:['Slip edit','Ripple edit','Cut'], answer:1, explain:'Ripple edit shifts later clips to keep timing aligned.' },
  { id:'q2', q:'Best audio peak level for YouTube?', choices:['0 dB','-6 to -3 dB','-24 dB'], answer:1, explain:'Aim for peaks around -6 to -3 dB to avoid clipping.' },
  { id:'q3', q:'A LUT is mainly used for…', choices:['Stabilization','Color grading','Noise reduction'], answer:1, explain:'LUTs map colors/tones for a starting grade.' },
  { id:'q4', q:'Classic cinematic frame rate?', choices:['24 fps','60 fps','15 fps'], answer:0, explain:'24 fps is the classic cinematic frame rate.' }
];

const LS = {
  lessons: 've_ultra_lessons',
  quizzes:  've_ultra_quizzes',
  prefs:    've_ultra_prefs',
  profile:  've_ultra_profile',
  notes:    've_ultra_notes',       // { [lessonId]: { text, timestamps: [] } }
  bookmarks:'ve_ultra_bookmarks'
};

const load = (k,d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d } catch { return d } };
const save = (k,v) => localStorage.setItem(k, JSON.stringify(v));

let lessonProgress = load(LS.lessons, {});
let quizProgress = load(LS.quizzes, {});
let prefs = load(LS.prefs, { dark:true, kid:false });
let profile = load(LS.profile, { name:'', avatar:'🙂' });
let notes = load(LS.notes, {});
let bookmarks = load(LS.bookmarks, {});

function getVideos(){
  const extra = load(VIDEO_DATA_KEY, []);
  return [...DEFAULT_VIDEOS, ...extra];
}

// helpers
const $ = (q,root=document)=>root.querySelector(q);
const $$ = (q,root=document)=>[...root.querySelectorAll(q)];
const pct = n=>Math.round(n*100)+'%';
function computeProgress(){
  const videos = getVideos();
  const total = videos.length;
  const done = Object.values(lessonProgress).filter(Boolean).length;
  const qSolved = Object.values(quizProgress).filter(v=>v?.correct).length;
  return { total, done, qSolved, pct: total? done/total : 0 };
}

// header/menu toggles
const hamburger = $('#hamburger');
const nav = $('#nav');
hamburger.addEventListener('click', ()=>{ const open = !nav.classList.contains('open'); nav.classList.toggle('open', open); hamburger.setAttribute('aria-expanded', open?'true':'false'); });

const darkToggle = $('#darkToggle');
const kidToggle = $('#kidToggle');
function applyTheme(){ document.body.classList.toggle('light', !prefs.dark); document.body.classList.toggle('kid', !!prefs.kid); darkToggle.checked = !!prefs.dark; kidToggle.checked = !!prefs.kid; }
darkToggle.addEventListener('change', ()=>{ prefs.dark = darkToggle.checked; save(LS.prefs, prefs); applyTheme(); });
kidToggle.addEventListener('change', ()=>{ prefs.kid = kidToggle.checked; save(LS.prefs, prefs); applyTheme(); });

// terms, year, reset
const termsModal = $('#termsModal');
$('#termsBtn').addEventListener('click', ()=> termsModal.showModal());
$('#termsBtn2').addEventListener('click', ()=> termsModal.showModal());
$('#year').textContent = new Date().getFullYear();
$('#termsDate').textContent = new Date().toLocaleDateString();

$('#resetBtn').addEventListener('click', ()=>{ if(confirm('Reset all saved progress on this device?')){ lessonProgress={}; quizProgress={}; notes={}; bookmarks={}; save(LS.lessons, lessonProgress); save(LS.quizzes, quizProgress); save(LS.notes, notes); save(LS.bookmarks, bookmarks); renderAll(); } });

// catalogue, filters, sort, CSV import
const videoGrid = $('#videoGrid');
const searchInput = $('#searchInput');
const levelSelect = $('#levelSelect');
const sortSelect = $('#sortSelect');
const csvInput = $('#csvInput');
let currentVideo = null;

function renderVideos(){
  const q = (searchInput.value||'').toLowerCase();
  const lvl = levelSelect.value;
  const sort = sortSelect.value;
  let videos = getVideos().filter(v => (lvl==='all' || v.level===lvl) && v.title.toLowerCase().includes(q));
  if(sort==='title') videos.sort((a,b)=>a.title.localeCompare(b.title));
  if(sort==='level') videos.sort((a,b)=>a.level.localeCompare(b.level));
  if(sort==='recent') videos.sort((a,b)=> ( (notes[b.id]?.lastViewed||0) - (notes[a.id]?.lastViewed||0) ));
  videoGrid.innerHTML='';
  videos.forEach(v=>{
    const card = document.createElement('article'); card.className='card video-card';
    const done = !!lessonProgress[v.id];
    const bookmarked = !!bookmarks[v.id];
    const noteCount = (notes[v.id]?.text ? 1 : 0) + (notes[v.id]?.timestamps?.length||0);
    card.innerHTML = `
      <div class="thumb"><img src="https://img.youtube.com/vi/${v.yt}/hqdefault.jpg" alt="${v.title} thumbnail"/><span class="play">▶ Play</span></div>
      <div class="video-body"><h3>${v.title} ${bookmarked? '🔖':''}</h3><div class="meta">Level: ${v.level} · ~${v.mins} min · ${noteCount} notes</div>
      <div class="done-row"><div class="progress" style="flex:1"><span style="width:${done?'100%':'0%'}"></span></div>
      <label style="display:flex;align-items:center;gap:.35rem"><input type="checkbox" ${done?'checked':''} data-done="${v.id}" /> <span class="meta">Done</span></label></div></div>`;
    card.querySelector('.thumb').addEventListener('click', ()=> openPlayer(v));
    card.querySelector('[data-done]').addEventListener('change', (e)=>{ lessonProgress[v.id]=e.target.checked; save(LS.lessons, lessonProgress); renderVideos(); updateStats(); });
    videoGrid.appendChild(card);
  });
}

searchInput.addEventListener('input', renderVideos);
levelSelect.addEventListener('change', renderVideos);
sortSelect.addEventListener('change', renderVideos);

// CSV import: simple CSV with columns: yt,title,level,mins
csvInput.addEventListener('change', (e)=>{
  const f = e.target.files[0]; if(!f) return;
  const reader = new FileReader(); reader.onload = () => {
    const text = reader.result; const lines = text.split('\n').map(l=>l.trim()).filter(Boolean);
    const parsed = [];
    for(let i=0;i<lines.length;i++){ const cols = lines[i].split(','); if(cols.length>=2){ parsed.push({ id: 'csv_'+i, yt: cols[0].trim(), title: cols[1].trim(), level: cols[2]?.trim()||'All', mins: parseInt(cols[3])||5 }); } }
    const existing = load(VIDEO_DATA_KEY, []); save(VIDEO_DATA_KEY, [...existing, ...parsed]); alert('Imported '+parsed.length+' lessons.'); renderAll();
  }; reader.readAsText(f);
});

// player modal, notes, bookmarks, timestamps
const watchModal = $('#watchModal'), player = $('#player'), playerTitle = $('#playerTitle'), playerMeta = $('#playerMeta');
const markDoneBtn = $('#markDoneBtn'), bookmarkBtn = $('#bookmarkBtn'), copyLinkBtn = $('#copyLinkBtn');
const lessonNotes = $('#lessonNotes'), addTimestamp = $('#addTimestamp'), timestampInput = $('#timestampInput'), timestampsList = $('#timestampsList'), clearNotes = $('#clearNotes');

function openPlayer(v){
  currentVideo = v;
  // update last viewed
  notes[v.id] = notes[v.id] || { text:'', timestamps:[], lastViewed:0 };
  notes[v.id].lastViewed = Date.now();
  save(LS.notes, notes);
  playerTitle.textContent = v.title; playerMeta.textContent = `${v.level} • ~${v.mins} min`;
  player.src = `https://www.youtube.com/embed/${v.yt}`;
  lessonNotes.value = notes[v.id].text || '';
  renderTimestamps();
  bookmarkBtn.textContent = bookmarks[v.id] ? '🔖 Bookmarked' : '🔖 Bookmark';
  watchModal.showModal();
}

watchModal.addEventListener('close', ()=>{ player.src=''; currentVideo=null; save(LS.notes, notes); renderAll(); });

markDoneBtn.addEventListener('click', ()=>{ if(!currentVideo) return; lessonProgress[currentVideo.id]=true; save(LS.lessons, lessonProgress); renderVideos(); updateStats(); watchModal.close(); });
bookmarkBtn.addEventListener('click', ()=>{ if(!currentVideo) return; bookmarks[currentVideo.id]= !bookmarks[currentVideo.id]; save(LS.bookmarks, bookmarks); bookmarkBtn.textContent = bookmarks[currentVideo.id] ? '🔖 Bookmarked' : '🔖 Bookmark'; renderVideos(); });

copyLinkBtn.addEventListener('click', ()=>{ if(!currentVideo) return; const url = `https://youtu.be/${currentVideo.yt}`; navigator.clipboard?.writeText(url).then(()=>alert('Link copied!')).catch(()=>alert('Copy failed')); });

lessonNotes.addEventListener('input', ()=>{ if(!currentVideo) return; notes[currentVideo.id]= notes[currentVideo.id] || { text:'', timestamps:[], lastViewed:Date.now() }; notes[currentVideo.id].text = lessonNotes.value; save(LS.notes, notes); });

addTimestamp.addEventListener('click', ()=>{ if(!currentVideo) return; const t = timestampInput.value.trim(); if(!t) return alert('Enter a timestamp like 01:23'); notes[currentVideo.id]= notes[currentVideo.id] || { text:'', timestamps:[], lastViewed:Date.now() }; notes[currentVideo.id].timestamps = notes[currentVideo.id].timestamps || []; notes[currentVideo.id].timestamps.push(t); save(LS.notes, notes); timestampInput.value=''; renderTimestamps(); });

clearNotes.addEventListener('click', ()=>{ if(!currentVideo) return; if(confirm('Clear notes for this lesson?')){ notes[currentVideo.id]={text:'',timestamps:[],lastViewed:Date.now()}; lessonNotes.value=''; save(LS.notes, notes); renderTimestamps(); } });

function renderTimestamps(){ timestampsList.innerHTML = ''; if(!currentVideo) return; const tlist = notes[currentVideo.id]?.timestamps || []; if(tlist.length===0){ timestampsList.textContent = 'No timestamps yet.'; return; } tlist.forEach((t,i)=>{ const b = document.createElement('button'); b.className='btn ghost'; b.type='button'; b.style.padding='6px'; b.textContent = t; b.addEventListener('click', ()=>{ navigator.clipboard?.writeText(t); alert('Timestamp copied to clipboard: '+t); }); timestampsList.appendChild(b); }); }

// quizzes (same as before)
const quizGrid = $('#quizGrid');
function renderQuizzes(){ quizGrid.innerHTML=''; QUIZZES.forEach((qz,idx)=>{ const state = quizProgress[qz.id]||{attempts:0,correct:false}; const solved = !!state.correct; const card = document.createElement('article'); card.className='card'; card.innerHTML = `<div class="meta">Quiz ${idx+1}</div><h3 style="margin:.3rem 0 .4rem">${qz.q}</h3><div class="choices"></div><div class="meta">Attempts: <span class="tries">${state.attempts}</span></div><div class="meta result">${solved ? '✅ Correct! '+qz.explain : ''}</div>`; const choices = card.querySelector('.choices'); qz.choices.forEach((txt,i)=>{ const btn = document.createElement('button'); btn.className = 'btn ' + (solved ? 'ghost' : 'secondary'); btn.disabled = solved; btn.textContent = txt; btn.addEventListener('click', ()=>{ const st = quizProgress[qz.id]||{attempts:0}; st.attempts = (st.attempts||0)+1; if(i===qz.answer){ st.correct = true; card.querySelector('.result').textContent = '✅ Correct! '+qz.explain; } else { st.correct = false; card.querySelector('.result').textContent = '❌ Try again'; } quizProgress[qz.id]=st; save(LS.quizzes, quizProgress); renderQuizzes(); updateStats(); }); choices.appendChild(btn); }); quizGrid.appendChild(card); }); }

// achievements (same logic)
const achievements = $('#achievements'); const badgeStrip = $('#badgeStrip');
function renderAchievements(){ const { total, done, qSolved } = computeProgress(); const items = []; if(done>=1) items.push({emoji:'🌱',title:'First Cut',meta:'Completed your first lesson.'}); if(done>=Math.ceil(total/2)) items.push({emoji:'🚀',title:'Halfway Hero',meta:'50% of lessons done.'}); if(total>0 && done===total) items.push({emoji:'🏆',title:'Editor Pro',meta:'All lessons complete!'}); if(qSolved>=1) items.push({emoji:'🧠',title:'Quiz Whiz',meta:'Solved your first quiz.'}); if(qSolved>=QUIZZES.length) items.push({emoji:'🎯',title:'Challenge Champ',meta:'Solved all quizzes.'}); achievements.innerHTML=''; badgeStrip.innerHTML=''; if(items.length===0){ achievements.innerHTML = '<p class="muted">No achievements yet. Finish lessons and quizzes to unlock badges!</p>'; return; } items.forEach(b=>{ const card = document.createElement('article'); card.className='card'; card.innerHTML = `<h3>${b.emoji} ${b.title}</h3><p class="meta">${b.meta}</p>`; achievements.appendChild(card); const span = document.createElement('span'); span.className='badge'; span.textContent = `${b.emoji} ${b.title}`; badgeStrip.appendChild(span); }); $('#certificateBtn').disabled = !(items.find(i=>i.title==='Editor Pro') && items.find(i=>i.title==='Challenge Champ')); }

// stats
function updateStats(){ const { total, done, qSolved, pct:pp } = computeProgress(); $('#overallBar').style.width = pct(pp); $('#overallPct').textContent = pct(pp); $('#progressMeta').textContent = `${done} of ${total} lessons • ${qSolved} quizzes solved`; renderAchievements(); }

// profile UI
const avatarChoices = ['🙂','😀','🤩','😎','🦊','🐯','🐼','🐨','🐸','🐵']; const avatarRow = $('#avatarRow');
function renderProfileUI(){ $('#nickname').value = profile.name||''; avatarRow.innerHTML=''; avatarChoices.forEach(a=>{ const b = document.createElement('button'); b.type='button'; b.className='avatar' + (profile.avatar===a ? ' selected' : ''); b.textContent = a; b.addEventListener('click', ()=>{ profile.avatar = a; save(LS.profile, profile); renderProfileUI(); }); avatarRow.appendChild(b); }); }
$('#saveProfile').addEventListener('click', ()=>{ profile.name = ($('#nickname').value||'').trim(); save(LS.profile, profile); alert('Profile saved!'); });
$('#clearProfile').addEventListener('click', ()=>{ if(confirm('Clear profile?')){ profile={name:'',avatar:'🙂'}; save(LS.profile, profile); renderProfileUI(); } });

// export/import progress JSON
$('#exportBtn').addEventListener('click', ()=>{ const payload = { lessonProgress, quizProgress, prefs, profile, notes, bookmarks, videos: load(VIDEO_DATA_KEY,[]) }; const data = JSON.stringify(payload, null, 2); const blob = new Blob([data], {type:'application/json'}); const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = 've_progress_'+(new Date().toISOString().slice(0,10))+'.json'; a.click(); URL.revokeObjectURL(url); });
$('#importFile').addEventListener('change', (e)=>{ const f = e.target.files[0]; if(!f) return; const r = new FileReader(); r.onload = ()=>{ try{ const p = JSON.parse(r.result); lessonProgress = p.lessonProgress||lessonProgress; quizProgress = p.quizProgress||quizProgress; prefs = p.prefs||prefs; profile = p.profile||profile; notes = p.notes||notes; bookmarks = p.bookmarks||bookmarks; if(p.videos) save(VIDEO_DATA_KEY, p.videos); save(LS.lessons, lessonProgress); save(LS.quizzes, quizProgress); save(LS.prefs, prefs); save(LS.profile, profile); save(LS.notes, notes); save(LS.bookmarks, bookmarks); alert('Import successful'); renderAll(); }catch(err){ alert('Invalid file'); } }; r.readAsText(f); });
$('#importBtn').addEventListener('click', ()=> $('#importFile').click());

// certificate via canvas (reuse existing)
const certBtn = $('#certificateBtn'); const certCanvas = $('#certCanvas');
certBtn.addEventListener('click', ()=>{ const ctx = certCanvas.getContext('2d'); const W = certCanvas.width, H = certCanvas.height; ctx.fillStyle='#0b1120'; ctx.fillRect(0,0,W,H); ctx.strokeStyle='#22c55e'; ctx.lineWidth=16; ctx.strokeRect(40,40,W-80,H-80); ctx.fillStyle='#e5e7eb'; ctx.font='bold 68px Arial'; ctx.textAlign='center'; ctx.fillText('Certificate of Completion', W/2, 200); ctx.font='36px Arial'; const name = profile.name||'Star Editor'; ctx.fillText(`Awarded to ${name} ${profile.avatar||''}`, W/2, 320); ctx.font='28px Arial'; ctx.fillText('For completing all lessons and quizzes in', W/2, 380); ctx.font='bold 42px Arial'; ctx.fillText('Video Editing Academy', W/2, 440); ctx.font='24px Arial'; ctx.fillText(new Date().toLocaleString(), W/2, 520); const link = document.createElement('a'); link.download='certificate.png'; link.href = certCanvas.toDataURL('image/png'); link.click(); });

// helper render all
function renderAll(){ applyTheme(); renderVideos(); renderQuizzes(); renderProfileUI(); updateStats(); }
renderAll();

// close nav on link click for mobile
$$('#nav a').forEach(a=>a.addEventListener('click', ()=> nav.classList.remove('open')));


// === Playlist Loader ===
const API_KEY = "AIzaSyCWbVN6icy91KMU6Cotb3jS5O7-KHXfW6U";
const PLAYLIST_ID = "PLGUzmQRdb8zEq9W-oYGt_H8DStNAcdabm";

// Override the default videos array with playlist data
async function loadPlaylistVideos() {
    try {
        let videos = [];
        let nextPageToken = "";
        do {
            const res = await fetch(`https://www.googleapis.com/youtube/v3/playlistItems?part=snippet&maxResults=50&playlistId=${PLAYLIST_ID}&key=${API_KEY}&pageToken=${nextPageToken}`);
            const data = await res.json();
            if (data.error) throw new Error(data.error.message);

            data.items.forEach(item => {
                const videoId = item.snippet.resourceId.videoId;
                const title = item.snippet.title;
                const thumbnail = item.snippet.thumbnails.medium.url;
                videos.push({
                    yt: videoId,
                    title: title,
                    level: "Beginner",
                    mins: 10,
                    thumb: thumbnail
                });
            });

            nextPageToken = data.nextPageToken || "";
        } while (nextPageToken);

        // Replace existing videos list in app
        LESSONS.splice(0, LESSONS.length, ...videos);
        renderCatalogue(LESSONS);
    } catch (err) {
        console.error("Error loading playlist:", err);
    }
}

// Load playlist when page starts
document.addEventListener("DOMContentLoaded", loadPlaylistVideos);
