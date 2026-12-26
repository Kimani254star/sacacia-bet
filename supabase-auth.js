import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from "./supabase-config.js";

// Same storageKey as Sacacia, so a login on one is a login on the other (when hosted on the same domain).
export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: "acacia-bet-auth" }
});

/* Phone + password sign-in, identical to Sacacia so the same accounts work on both apps. */
function normalizePhone(raw) {
  let d = String(raw || "").replace(/[^\d]/g, "");
  if (d.startsWith("254")) d = d.slice(3);
  else if (d.startsWith("0")) d = d.slice(1);
  if (!/^[17]\d{8}$/.test(d)) throw new Error("Enter a valid Kenyan phone number, e.g. 0712 345 678.");
  return "254" + d;
}
const phoneLoginId = raw => "adminacaciabooks+" + normalizePhone(raw) + "@gmail.com";
const prettyPhone = p => p ? "0" + String(p).replace(/^254/, "") : "";

function friendlyError(error, isPhone) {
  const m = (error && error.message) || "Authentication failed.";
  if (/invalid login credentials/i.test(m)) return isPhone ? "Wrong phone number or password." : "Wrong email or password.";
  if (/email not confirmed/i.test(m)) return "This account still needs confirming. Ask the admin to turn off 'Confirm email' in Supabase.";
  if (/rate limit/i.test(m)) return "Too many attempts. Wait a little and try again.";
  if (/already registered|already exists/i.test(m)) return isPhone ? "This phone number is already registered. Log in instead." : m;
  return m;
}

function applySession(session) {
  const st = window.state;
  if (!st) return;
  if (session) {
    const u = session.user, md = u.user_metadata || {};
    const phone = md.phone || "";
    const name = md.display_name || (phone ? prettyPhone(phone) : (u.email || "Account").split("@")[0]);
    st.currentUser = { id: u.id, email: phone ? prettyPhone(phone) : u.email, name, role: "user", supabase: true };
    st.adminUnlocked = false;
  } else if (st.currentUser && st.currentUser.role !== "admin") {
    st.currentUser = null; // stale demo login from before Supabase was connected
  }
  if (window.saveState) window.saveState();
  if (window.updateHeaderUI) window.updateHeaderUI();
  if (window.renderMainContent) window.renderMainContent();
}

window.AcaciaAuth = {
  supabase,
  async login(identifier, password) {
    const id = String(identifier || "").trim();
    const isPhone = !id.includes("@");
    try {
      const { data, error } = await supabase.auth.signInWithPassword({ email: isPhone ? phoneLoginId(id) : id, password });
      if (error) throw error;
      return data.session;
    } catch (e) { throw new Error(friendlyError(e, isPhone)); }
  },
  async register({ phone, password, dob, ageOk }) {
    const p = normalizePhone(phone);
    if (!ageOk) throw new Error("You must confirm the age and responsible-play declaration.");
    if (!dob) throw new Error("Enter your date of birth.");
    const age = (Date.now() - new Date(dob).getTime()) / 31557600000;
    if (!Number.isFinite(age) || age < 18) throw new Error("You must be at least 18 years old to register.");
    if (!password || password.length < 6) throw new Error("Password must be at least 6 characters.");
    try {
      const { data, error } = await supabase.auth.signUp({
        email: "adminacaciabooks+" + p + "@gmail.com", password,
        options: { data: { phone: p, date_of_birth: dob, account_type: "customer" } }
      });
      if (error) throw error;
      return data.session; // null means "account created, now log in"
    } catch (e) { throw new Error(friendlyError(e, true)); }
  },
  async logout() {
    if (!(await window.AcaciaSync.signOut())) return;
    await supabase.auth.signOut();
    location.reload();
    await new Promise(() => {});   // nothing else runs before the reload
  }
};

supabase.auth.onAuthStateChange((_event, session) => applySession(session));
supabase.auth.getSession().then(({ data }) => applySession(data.session));

/* ---- per-user sync (no wallet balances) ---- */
const SYNCED = ['currency','theme','font','fontSize','sfx','dailyLimitKES','todayStakedKES','betSlip','stake','myBets','trades','tradeMode','demoBalance','notifications'];
const BET_KEY = "acacia_bet_state_v3";
const stored = () => { try { return JSON.parse(localStorage.getItem(BET_KEY) || "{}"); } catch (e) { return {}; } };
const put = change => { const s = stored(); change(s); localStorage.setItem(BET_KEY, JSON.stringify(s)); if (window.state) change(window.state); };
window.AcaciaSync.init({
  app: "bet",
  read: () => { const s = stored(), o = {}; SYNCED.forEach(k => { if (k in s) o[k] = s[k]; }); return o; },
  write: d => put(s => SYNCED.forEach(k => { if (k in d) s[k] = d[k]; })),
  clear: () => {
    const s = stored(); SYNCED.forEach(k => { delete s[k]; });
    localStorage.setItem(BET_KEY, JSON.stringify(s));
    window.saveState = () => {};   // the page reloads next; don't let the old user's data be written back
  }
});
const freshToken = async () => (await supabase.auth.getSession()).data.session?.access_token;
const startSync = s => { if (s) setTimeout(() => window.AcaciaSync.start(s.user.id, freshToken), 0); };
supabase.auth.onAuthStateChange((_e, s) => startSync(s));
