// ── Song data ──────────────────────────────────────────────────────────────
const songs = [
  {
    title: "Summer Breeze",
    artist: "The Chill Collective",
    src: "songs/song1.mp3",
    cover: "images/cover1.jpg",
    lyrics: [
      { time: 0,  text: "Warm winds blow through the open door" },
      { time: 5,  text: "Golden light on the wooden floor" },
      { time: 10, text: "Summer breeze, carry me away" },
      { time: 15, text: "Into the calm of a perfect day" },
    ],
  },
  {
    title: "Midnight Drive",
    artist: "Neon Pulse",
    src: "songs/song2.mp3",
    cover: "images/cover2.jpg",
    lyrics: [
      { time: 0,  text: "City lights blur in the rain" },
      { time: 5,  text: "Neon signs reflect the pain" },
      { time: 10, text: "Midnight drive, nowhere to go" },
      { time: 15, text: "Just the road and the radio" },
    ],
  },
  {
    title: "Golden Hour",
    artist: "Sunset Vibes",
    src: "songs/song3.mp3",
    cover: "images/cover3.jpg",
    lyrics: [
      { time: 0,  text: "The sky turns amber and rose" },
      { time: 5,  text: "The day quietly comes to a close" },
      { time: 10, text: "Golden hour, hold on tight" },
      { time: 15, text: "Before the world fades into night" },
    ],
  },
];

// ── State ──────────────────────────────────────────────────────────────────
let currentIndex  = 0;
let isPlaying     = false;
let shuffleOn     = false;
let repeatMode    = "none";   // "none" | "all" | "one"
let favorites     = new Set();
let recentPlayed  = [];       // array of song indices (most recent first)
let sleepTimer    = null;
let shuffleQueue  = [];

// ── DOM refs ───────────────────────────────────────────────────────────────
const audio        = document.getElementById("audio");
const playBtn      = document.getElementById("play-btn");
const prevBtn      = document.getElementById("prev-btn");
const nextBtn      = document.getElementById("next-btn");
const progressBar  = document.getElementById("progress-bar");
const currentTimeEl= document.getElementById("current-time");
const durationEl   = document.getElementById("duration");
const volumeBar    = document.getElementById("volume-bar");
const volumeLabel  = document.getElementById("volume-label");
const songTitleEl  = document.getElementById("song-title");
const songArtistEl = document.getElementById("song-artist");
const coverImg     = document.getElementById("cover-img");
const playlistEl   = document.getElementById("playlist");
const favListEl    = document.getElementById("fav-list");
const recentListEl = document.getElementById("recent-list");
const shuffleBtn   = document.getElementById("shuffle-btn");
const repeatBtn    = document.getElementById("repeat-btn");
const favBtn       = document.getElementById("fav-btn");
const searchInput  = document.getElementById("search-input");
const lyricsBody   = document.getElementById("lyrics-body");
const sleepSelect  = document.getElementById("sleep-select");
const sleepLabel   = document.getElementById("sleep-label");

// ── Playlist rendering ─────────────────────────────────────────────────────
function buildPlaylist(filter = "") {
  playlistEl.innerHTML = "";
  const q = filter.toLowerCase();
  songs.forEach((song, i) => {
    if (q && !song.title.toLowerCase().includes(q) && !song.artist.toLowerCase().includes(q)) return;
    playlistEl.appendChild(makeListItem(song, i));
  });
}

function buildFavorites() {
  favListEl.innerHTML = "";
  if (favorites.size === 0) {
    favListEl.innerHTML = '<li class="empty-msg">No favorites yet.</li>';
    return;
  }
  favorites.forEach(i => favListEl.appendChild(makeListItem(songs[i], i)));
}

function buildRecent() {
  recentListEl.innerHTML = "";
  if (recentPlayed.length === 0) {
    recentListEl.innerHTML = '<li class="empty-msg">Nothing played yet.</li>';
    return;
  }
  recentPlayed.forEach(i => recentListEl.appendChild(makeListItem(songs[i], i)));
}

function makeListItem(song, i) {
  const li = document.createElement("li");
  li.dataset.index = i;
  li.className = i === currentIndex ? "active" : "";
  li.innerHTML = `
    <img class="pl-thumb" src="${song.cover}" alt="${song.title}" />
    <div class="pl-info">
      <span class="pl-title">${song.title}</span>
      <span class="pl-artist">${song.artist}</span>
    </div>
    <span class="pl-fav ${favorites.has(i) ? "on" : ""}">&#x2665;</span>
  `;
  li.querySelector(".pl-fav").addEventListener("click", e => {
    e.stopPropagation();
    toggleFavorite(i);
  });
  li.addEventListener("click", () => loadSong(i, true));
  return li;
}

function refreshAllLists() {
  buildPlaylist(searchInput.value);
  buildFavorites();
  buildRecent();
  highlightActive();
}

function highlightActive() {
  document.querySelectorAll("#playlist li, #fav-list li, #recent-list li").forEach(li => {
    li.classList.toggle("active", parseInt(li.dataset.index) === currentIndex);
  });
}

// ── Load & play ────────────────────────────────────────────────────────────
function loadSong(index, autoPlay = false) {
  currentIndex = index;
  const song = songs[currentIndex];

  audio.src = song.src;
  songTitleEl.textContent  = song.title;
  songArtistEl.textContent = song.artist;
  coverImg.src = song.cover;
  coverImg.alt = song.title;
  progressBar.value = 0;
  currentTimeEl.textContent = "0:00";
  durationEl.textContent    = "0:00";

  // Update favorite button
  favBtn.classList.toggle("on", favorites.has(currentIndex));

  // Lyrics
  renderLyrics();

  // Track recently played (no duplicates at front)
  recentPlayed = recentPlayed.filter(i => i !== currentIndex);
  recentPlayed.unshift(currentIndex);
  if (recentPlayed.length > 10) recentPlayed.pop();

  refreshAllLists();

  if (autoPlay) {
    audio.play();
    setPlaying(true);
  } else {
    setPlaying(false);
  }
}

function setPlaying(state) {
  isPlaying = state;
  playBtn.innerHTML = isPlaying ? "&#9646;&#9646;" : "&#9654;";
  coverImg.classList.toggle("spinning", isPlaying);
}

// ── Controls ───────────────────────────────────────────────────────────────
playBtn.addEventListener("click", () => {
  if (isPlaying) { audio.pause(); setPlaying(false); }
  else           { audio.play();  setPlaying(true);  }
});

prevBtn.addEventListener("click", () => {
  // If more than 3s in, restart; else go previous
  if (audio.currentTime > 3) {
    audio.currentTime = 0;
  } else {
    currentIndex = (currentIndex - 1 + songs.length) % songs.length;
    loadSong(currentIndex, isPlaying);
  }
});

nextBtn.addEventListener("click", () => playNext(isPlaying));

function playNext(autoPlay = true) {
  if (repeatMode === "one") {
    audio.currentTime = 0;
    if (autoPlay) audio.play();
    return;
  }
  if (shuffleOn) {
    if (shuffleQueue.length === 0) refillShuffleQueue();
    currentIndex = shuffleQueue.pop();
  } else {
    currentIndex = (currentIndex + 1) % songs.length;
  }
  loadSong(currentIndex, autoPlay);
}

audio.addEventListener("ended", () => {
  if (repeatMode === "one") {
    audio.currentTime = 0;
    audio.play();
  } else if (repeatMode === "all" || shuffleOn) {
    playNext(true);
  } else if (currentIndex < songs.length - 1) {
    playNext(true);
  } else {
    setPlaying(false);
  }
});

// ── Progress ───────────────────────────────────────────────────────────────
audio.addEventListener("timeupdate", () => {
  if (!audio.duration) return;
  progressBar.value = (audio.currentTime / audio.duration) * 100;
  currentTimeEl.textContent = formatTime(audio.currentTime);
  syncLyrics(audio.currentTime);
});

audio.addEventListener("loadedmetadata", () => {
  durationEl.textContent = formatTime(audio.duration);
});

progressBar.addEventListener("input", () => {
  if (audio.duration) audio.currentTime = (progressBar.value / 100) * audio.duration;
});

// ── Volume ─────────────────────────────────────────────────────────────────
volumeBar.addEventListener("input", () => {
  audio.volume = volumeBar.value / 100;
  volumeLabel.textContent = `${volumeBar.value}%`;
});

// ── Shuffle ────────────────────────────────────────────────────────────────
shuffleBtn.addEventListener("click", () => {
  shuffleOn = !shuffleOn;
  shuffleBtn.classList.toggle("on", shuffleOn);
  if (shuffleOn) refillShuffleQueue();
});

function refillShuffleQueue() {
  shuffleQueue = songs.map((_, i) => i).filter(i => i !== currentIndex);
  for (let i = shuffleQueue.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffleQueue[i], shuffleQueue[j]] = [shuffleQueue[j], shuffleQueue[i]];
  }
}

// ── Repeat ─────────────────────────────────────────────────────────────────
repeatBtn.addEventListener("click", () => {
  const modes = ["none", "all", "one"];
  repeatMode = modes[(modes.indexOf(repeatMode) + 1) % modes.length];
  repeatBtn.classList.toggle("on", repeatMode !== "none");
  const icons = { none: "&#x1F501;", all: "&#x1F501;", one: "&#x1F502;" };
  repeatBtn.innerHTML = icons[repeatMode];
  repeatBtn.title = { none: "Repeat: Off", all: "Repeat: All", one: "Repeat: One" }[repeatMode];
});

// ── Favorites ──────────────────────────────────────────────────────────────
favBtn.addEventListener("click", () => toggleFavorite(currentIndex));

function toggleFavorite(index) {
  if (favorites.has(index)) favorites.delete(index);
  else favorites.add(index);
  favBtn.classList.toggle("on", favorites.has(currentIndex));
  refreshAllLists();
}

// ── Search ─────────────────────────────────────────────────────────────────
searchInput.addEventListener("input", () => buildPlaylist(searchInput.value));

// ── Tabs ───────────────────────────────────────────────────────────────────
document.querySelectorAll(".tab-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tab-btn").forEach(b => b.classList.remove("active"));
    document.querySelectorAll(".tab-content").forEach(c => c.classList.remove("active"));
    btn.classList.add("active");
    document.getElementById(`tab-${btn.dataset.tab}`).classList.add("active");
    if (btn.dataset.tab === "favorites") buildFavorites();
    if (btn.dataset.tab === "recent")    buildRecent();
  });
});

// ── Playback speed ─────────────────────────────────────────────────────────
document.querySelectorAll(".speed-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".speed-btn").forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
    audio.playbackRate = parseFloat(btn.dataset.speed);
  });
});

// ── Sleep timer ────────────────────────────────────────────────────────────
sleepSelect.addEventListener("change", () => {
  clearTimeout(sleepTimer);
  sleepLabel.textContent = "";
  const mins = parseInt(sleepSelect.value);
  if (!mins) return;

  let remaining = mins * 60;
  sleepLabel.textContent = formatTime(remaining);

  const tick = setInterval(() => {
    remaining--;
    sleepLabel.textContent = formatTime(remaining);
    if (remaining <= 0) {
      clearInterval(tick);
      audio.pause();
      setPlaying(false);
      sleepLabel.textContent = "Stopped";
      sleepSelect.value = "0";
    }
  }, 1000);

  sleepTimer = tick;
});

// ── Lyrics ─────────────────────────────────────────────────────────────────
function renderLyrics() {
  const song = songs[currentIndex];
  if (!song.lyrics || song.lyrics.length === 0) {
    lyricsBody.innerHTML = '<p class="lyrics-placeholder">No lyrics available.</p>';
    return;
  }
  lyricsBody.innerHTML = song.lyrics
    .map((line, i) => `<p class="lyric-line" data-index="${i}">${line.text}</p>`)
    .join("");
}

function syncLyrics(currentSec) {
  const song = songs[currentIndex];
  if (!song.lyrics || song.lyrics.length === 0) return;

  let activeIndex = 0;
  for (let i = 0; i < song.lyrics.length; i++) {
    if (currentSec >= song.lyrics[i].time) activeIndex = i;
  }

  const lines = lyricsBody.querySelectorAll(".lyric-line");
  lines.forEach((line, i) => {
    line.classList.toggle("active", i === activeIndex);
  });

  // Auto-scroll active line into view
  const activeLine = lyricsBody.querySelector(".lyric-line.active");
  if (activeLine) activeLine.scrollIntoView({ block: "nearest", behavior: "smooth" });
}

// ── Helpers ────────────────────────────────────────────────────────────────
function formatTime(secs) {
  if (isNaN(secs) || secs < 0) return "0:00";
  const m = Math.floor(secs / 60);
  const s = Math.floor(secs % 60).toString().padStart(2, "0");
  return `${m}:${s}`;
}

// ── Init ───────────────────────────────────────────────────────────────────
audio.volume = volumeBar.value / 100;
buildPlaylist();
loadSong(0);
