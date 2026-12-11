/* ---------- Sample data ---------- */
const BOOKS = [
  {id:1,title:"Introduction to Calculus",author:"M. Hargrove",subject:"Mathematics",year:2022,color:"#2748b8"},
  {id:2,title:"Linear Algebra Essentials",author:"P. Anand",subject:"Mathematics",year:2021,color:"#3b5bdb"},
  {id:3,title:"Principles of Biology",author:"L. Okafor",subject:"Biology",year:2023,color:"#1d7a4d"},
  {id:4,title:"Organic Chemistry Basics",author:"R. Delgado",subject:"Chemistry",year:2020,color:"#8a4fbf"},
  {id:5,title:"Data Structures in Practice",author:"S. Lindqvist",subject:"Computer Science",year:2023,color:"#14213d"},
  {id:6,title:"Modern Physics",author:"T. Nakamura",subject:"Physics",year:2022,color:"#b4551d"},
  {id:7,title:"Academic Writing Guide",author:"E. Whitfield",subject:"Literature",year:2021,color:"#a12f5b"},
  {id:8,title:"Microeconomics Today",author:"J. Mbeki",subject:"Economics",year:2022,color:"#0e7490"}
];

/* ---------- Storage helpers (demo only: data stays in this browser) ---------- */
const store = {
  get(k, d){ try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v){ try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
};
let memUsers = null, memSession = null;               // fallback if storage is blocked
const getUsers = () => store.get("ss_users", memUsers || {});
const saveUsers = u => { memUsers = u; store.set("ss_users", u); };
const getSession = () => store.get("ss_session", memSession);
const saveSession = s => { memSession = s; store.set("ss_session", s); };

async function hash(text){
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2,"0")).join("");
}

/* ---------- UI refs ---------- */
const $ = id => document.getElementById(id);
const dlg = $("authDlg");
let mode = "login";

function toast(text){
  const t = $("toast"); t.textContent = text; t.classList.add("show");
  clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove("show"), 2600);
}

/* ---------- Catalog ---------- */
const subjects = ["All subjects", ...new Set(BOOKS.map(b => b.subject))];
$("subject").innerHTML = subjects.map(s => `<option>${s}</option>`).join("");

function renderBooks(){
  const q = $("q").value.trim().toLowerCase(), s = $("subject").value;
  const list = BOOKS.filter(b =>
    (s === "All subjects" || b.subject === s) &&
    (b.title + " " + b.author).toLowerCase().includes(q));
  $("grid").innerHTML = list.length ? list.map(b => `
    <article class="book">
      <div class="cover" style="background:${b.color}">${b.title}</div>
      <div class="body">
        <span class="tag">${b.subject}</span>
        <h3>${b.title}</h3>
        <div class="meta">${b.author} · ${b.year}</div>
        <button class="btn small" data-dl="${b.id}">Download</button>
      </div>
    </article>`).join("")
    : `<p class="empty">No books match your search. Try a different title or subject.</p>`;
}
$("q").addEventListener("input", renderBooks);
$("subject").addEventListener("change", renderBooks);

$("grid").addEventListener("click", e => {
  const id = e.target.dataset.dl;
  if (!id) return;
  const user = getSession();
  if (!user){ openAuth("login"); toast("Log in to download books."); return; }
  downloadBook(BOOKS.find(b => b.id == id), user);
});

function downloadBook(book, email){
  // Replace this with a link to your real file, e.g. /files/book-1.pdf
  try {
    const blob = new Blob([`${book.title}\nby ${book.author}\n\nSample file. Replace with the real book.`], {type:"text/plain"});
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = book.title.replace(/\s+/g,"-") + ".txt";
    a.click();
    URL.revokeObjectURL(a.href);
  } catch {}
  const users = getUsers();
  const u = users[email];
  if (u && !u.downloads.includes(book.id)){ u.downloads.push(book.id); saveUsers(users); }
  renderLibrary();
  toast(`Downloaded “${book.title}”`);
}

/* ---------- Library ---------- */
function renderLibrary(){
  const email = getSession();
  const u = email && getUsers()[email];
  $("library").hidden = !u;
  if (!u) return;
  $("libList").innerHTML = u.downloads.length
    ? u.downloads.map(id => { const b = BOOKS.find(x => x.id === id);
        return `<li><span>${b.title}</span><span class="meta">${b.author}</span></li>`; }).join("")
    : `<li><span class="meta">Nothing yet. Download a book from the catalog.</span></li>`;
}

/* ---------- Auth ---------- */
function setMode(m){
  mode = m;
  $("tabLogin").setAttribute("aria-selected", m === "login");
  $("tabSignup").setAttribute("aria-selected", m === "signup");
  $("nameRow").hidden = m !== "signup";
  $("authSubmit").textContent = m === "login" ? "Log in" : "Create account";
  $("pass").autocomplete = m === "login" ? "current-password" : "new-password";
  $("authMsg").textContent = "";
}
function openAuth(m){ setMode(m); dlg.showModal(); $("email").focus(); }

$("loginBtn").onclick = () => openAuth("login");
$("signupBtn").onclick = () => openAuth("signup");
$("tabLogin").onclick = () => setMode("login");
$("tabSignup").onclick = () => setMode("signup");
$("closeDlg").onclick = () => dlg.close();
dlg.addEventListener("click", e => { if (e.target === dlg) dlg.close(); });
$("authForm").addEventListener("keydown", e => { if (e.key === "Enter") $("authSubmit").click(); });

$("authSubmit").onclick = async () => {
  const email = $("email").value.trim().toLowerCase();
  const pass = $("pass").value;
  const name = $("name").value.trim();
  const msg = $("authMsg");
  if (!/^\S+@\S+\.\S+$/.test(email)) return msg.textContent = "Enter a valid email address.";
  if (pass.length < 8) return msg.textContent = "Password must be at least 8 characters.";
  const users = getUsers();
  const h = await hash(pass);

  if (mode === "signup"){
    if (!name) return msg.textContent = "Enter your full name.";
    if (users[email]) return msg.textContent = "An account with this email already exists. Log in instead.";
    users[email] = {name, hash:h, downloads:[]};
    saveUsers(users);
  } else {
    if (!users[email] || users[email].hash !== h) return msg.textContent = "Email or password is incorrect.";
  }
  saveSession(email);
  dlg.close();
  $("pass").value = "";
  updateAuthUI();
  toast(mode === "signup" ? "Account created. You can now download books." : "Logged in.");
};

$("logoutBtn").onclick = () => { saveSession(null); updateAuthUI(); toast("Logged out."); };

function updateAuthUI(){
  const email = getSession();
  const u = email && getUsers()[email];
  const on = !!u;
  $("loginBtn").hidden = $("signupBtn").hidden = on;
  $("logoutBtn").hidden = $("libLink").hidden = $("hello").hidden = !on;
  if (on) $("hello").textContent = "Hi, " + u.name.split(" ")[0];
  renderLibrary();
}

renderBooks();
updateAuthUI();
