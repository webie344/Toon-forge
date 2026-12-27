/* Credits, payments, the one-time owner setup form and the owner's dashboard.
   Payments are manual: the buyer sends money, submits the transaction ID, and the owner presses Accept.
   The real protection is firestore.rules: only the owner can add credits. */
export const COST = 50;
export const PLANS = [
  { id: 'starter', name: 'Starter', ngn: 1000, credits: 300, days: 0 },
  { id: 'creator', name: 'Creator', ngn: 2000, credits: 700, days: 0 },
  { id: 'month', name: 'One month unlimited', ngn: 50000, credits: 0, days: 30 },
];
// about how much 1 naira is worth (rates checked late December 2026)
export const CURRENCIES = [
  ['NGN', 'Nigeria (₦ naira)', 1], ['GHS', 'Ghana (cedi)', 0.00861], ['KES', 'Kenya (shilling)', 0.0932],
  ['UGX', 'Uganda (shilling)', 3.07], ['TZS', 'Tanzania (shilling)', 1.97], ['RWF', 'Rwanda (franc)', 1.06],
  ['ZAR', 'South Africa (rand)', 0.0128], ['XOF', 'West Africa CFA (Senegal, Côte d’Ivoire, Benin)', 0.443], ['XAF', 'Central Africa CFA (Cameroon, Gabon)', 0.443],
];
export function price(ngn, code) {
  if (code === 'NGN') return '₦' + ngn.toLocaleString('en');
  const rate = CURRENCIES.find((c) => c[0] === code)[2], v = ngn * rate;
  return `about ${code} ${v.toLocaleString('en', { maximumFractionDigits: v < 100 ? 2 : 0 })}`;
}
const planById = (id) => PLANS.find((p) => p.id === id);
const what = (p) => (p.days ? `unlimited videos for ${p.days} days` : `${p.credits} credits (${p.credits / COST} videos)`);
const millis = (t) => (t?.toMillis ? t.toMillis() : 0);

const SHARED = ['groqKey', 'groqBase', 'chatModel', 'ttsProvider', 'ttsModel', 'ttsDailyLimit', 'elevenKey', 'cloudName', 'uploadPreset'];
const filled = (o) => Object.fromEntries(SHARED.filter((k) => o && o[k] !== undefined && o[k] !== '').map((k) => [k, o[k]]));

export function createPay({ backend, toast, esc, onAdmin, ownerSettings, adoptSettings }) {
  const $ = (s) => document.querySelector(s);
  let shared = {}, loaded = false, seq = 0, user = null, config = null, configKnown = false, wallet = null, mine = [], all = [], unsubs = [];
  const online = () => backend.mode === 'firebase' && !!backend.fb;
  const fs = () => backend.fb.fs, db = () => backend.fb.db;
  const isAdmin = () => !!(user && config && config.adminUid === user.uid);
  const unlimited = () => millis(wallet?.unlimitedUntil) > Date.now();
  const balanceText = () => (isAdmin() ? 'Owner account: downloads are free.' : unlimited() ? `Unlimited until ${new Date(millis(wallet.unlimitedUntil)).toLocaleDateString()}.` : `You have ${wallet?.credits || 0} credits. Each video costs ${COST}.`);
  const stop = () => { unsubs.forEach((u) => u()); unsubs = []; };
  const oops = (what2) => (e) => { console.warn(what2, e); if (config && !isAdmin()) return toast('Something went wrong. Please try again.', 'error'); toast(`${what2}: ${e.code === 'permission-denied' ? 'Firebase refused. Publish the rules in firestore.rules.' : e.message}`, 'error', 8000); };

  /** owner only: save the keys where users' apps can read them. `merge` keeps keys this device does not have. */
  async function shareKeys(settings, merge) {
    const data = filled(settings);
    if (!online() || !isAdmin() || (merge && !Object.keys(data).length)) return;
    try { await fs().setDoc(fs().doc(db(), 'config', 'shared'), data, { merge: merge || !loaded }); }   // never replace keys this device has not loaded yet
    catch (e) { oops('Could not share your keys with users')(e); }
  }
  async function readConfig() {
    const n = seq;
    if (!online()) { config = null; configKnown = false; return; }
    try { const s = await fs().getDoc(fs().doc(db(), 'config', 'app')); if (n !== seq) return; config = s.exists() ? s.data() : null; configKnown = true; }
    catch (e) { oops('Could not read the payment setup')(e); }
  }

  async function onUser(u) {
    const n = ++seq;
    user = u; stop(); wallet = null; mine = []; all = []; config = null; configKnown = false; shared = {}; loaded = false;
    await readConfig();
    if (n !== seq) return;                       // the account changed while we were reading
    if (user && online() && config) {
      // the owner's keys: every signed-in user's app uses them, they are never put in a field on screen
      unsubs.push(fs().onSnapshot(fs().doc(db(), 'config', 'shared'), (s) => {
        shared = s.exists() ? filled(s.data()) : {};
        if (!isAdmin() || (s.metadata.fromCache && !s.exists())) return;
        const first = !loaded; loaded = true;
        adoptSettings(shared);                       // a new browser gets the owner's saved keys back
        if (first) shareKeys(ownerSettings(), true); // and anything only this device had is uploaded
      }, (e) => console.warn('shared keys', e)));
      unsubs.push(fs().onSnapshot(fs().doc(db(), 'wallets', user.uid), (s) => {
        const before = wallet; wallet = s.exists() ? s.data() : { credits: 0 };
        if (before && ((wallet.credits || 0) > (before.credits || 0) || millis(wallet.unlimitedUntil) > millis(before.unlimitedUntil))) toast('Payment accepted. Your credits are ready!', 'ok', 8000);
        render();
      }, oops('Could not read your credits')));
      const col = fs().collection(db(), 'payments');
      const sorted = (snap) => snap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (millis(b.createdAt) || Date.now()) - (millis(a.createdAt) || Date.now()));
      unsubs.push(fs().onSnapshot(fs().query(col, fs().where('uid', '==', user.uid)), (s) => { mine = sorted(s); render(); }, oops('Could not read your payments')));
      if (isAdmin()) unsubs.push(fs().onSnapshot(col, (s) => { all = sorted(s); render(); }, oops('Could not read payments')));
    }
    render();
  }

  const paymentRow = (p, buttons) => {
    const plan = planById(p.plan);
    return `<div class="pay-row"><div><b>${esc(plan ? plan.name : p.plan)}</b> · ${plan ? price(plan.ngn, 'NGN') : ''}${p.currency && p.currency !== 'NGN' && plan ? ` (${price(plan.ngn, p.currency)})` : ''}</div>
      ${buttons ? `<div>${esc(p.email || '')}</div><div>Sent with <b>${esc(p.method || '')}</b> by <b>${esc(p.sender || '')}</b></div><div>Transaction ID: <b>${esc(p.reference || '')}</b></div>` : `<div class="hint">${esc(p.reference || '')}</div>`}
      <div class="hint">${millis(p.createdAt) ? new Date(millis(p.createdAt)).toLocaleString() : 'just now'} · ${p.status === 'approved' ? '✅ accepted' : p.status === 'rejected' ? '❌ rejected' : '⏳ waiting'}</div>
      ${buttons && p.status === 'pending' ? `<div class="pay-btns"><button type="button" class="btn primary" data-ok="${esc(p.id)}">Accept</button><button type="button" class="btn ghost" data-no="${esc(p.id)}">Reject</button></div>` : ''}</div>`;
  };

  function render() {
    onAdmin(isAdmin());
    const ai = $('#aiUrl'); if (ai && document.activeElement !== ai) ai.value = config?.aiProxy || '';
    const setup = $('#ownerSetup'); if (setup) setup.hidden = !(user && online() && configKnown && !config);
    const nav = $('#navAdmin'); if (nav) nav.hidden = !isAdmin();
    for (const id of ['#myBalance', '#payBalance']) { const el = $(id); if (el) el.textContent = config ? balanceText() : ''; }
    const panel = $('#creditsPanel'); if (panel) panel.hidden = !config;
    const hist = $('#myPayments'); if (hist) hist.innerHTML = mine.slice(0, 5).map((p) => paymentRow(p, false)).join('');
    const acc = $('#payAccounts');
    if (acc && config) acc.innerHTML = [config.opay && `<div><b>OPay:</b> <span class="acc">${esc(config.opay)}</span></div>`, config.momo && `<div><b>MoMo:</b> <span class="acc">${esc(config.momo)}</span></div>`, `<div><b>Name:</b> ${esc(config.payName || '')}</div>`].filter(Boolean).join('');
    if (!isAdmin()) return;
    const pending = all.filter((p) => p.status === 'pending'), ok = all.filter((p) => p.status === 'approved');
    $('#navAdminCount').textContent = pending.length || '';
    $('#statPending').textContent = pending.length;
    $('#statApproved').textContent = ok.length;
    $('#statTotal').textContent = price(ok.reduce((n, p) => n + (planById(p.plan)?.ngn || 0), 0), 'NGN');
    $('#adminPending').innerHTML = pending.map((p) => paymentRow(p, true)).join('') || '<p class="hint">Nothing waiting. New payments appear here by themselves.</p>';
    $('#adminHistory').innerHTML = all.filter((p) => p.status !== 'pending').slice(0, 30).map((p) => paymentRow(p, true)).join('') || '<p class="hint">No decisions yet.</p>';
  }

  /** Accept: add the credits and mark the payment in one step, so it can never be added twice */
  async function accept(id) {
    await fs().runTransaction(db(), async (tx) => {
      const pRef = fs().doc(db(), 'payments', id), pay = (await tx.get(pRef)).data();
      if (!pay || pay.status !== 'pending') throw new Error('That payment was already handled.');
      const plan = planById(pay.plan); if (!plan) throw new Error('Unknown plan.');
      const wRef = fs().doc(db(), 'wallets', pay.uid), snap = await tx.get(wRef), w = snap.exists() ? snap.data() : {};
      const next = { credits: (w.credits || 0) + plan.credits };
      if (plan.days) next.unlimitedUntil = fs().Timestamp.fromMillis(Math.max(Date.now(), millis(w.unlimitedUntil)) + plan.days * 864e5);
      tx.set(wRef, next, { merge: true });
      tx.update(pRef, { status: 'approved', decidedAt: fs().serverTimestamp() });
    });
  }

  /** may this video be downloaded? Takes the credits when needed; opens the payment page when there are not enough. */
  async function unlock() {
    if (!online()) return true;                       // no Firebase: there is nothing to charge with
    if (!configKnown) await readConfig();
    if (!configKnown) { toast('Could not check your credits. Check your internet and try again.', 'error'); return false; }
    if (!config || isAdmin() || unlimited()) return true;
    if ((wallet?.credits || 0) < COST) { openPay(); return false; }
    if (!confirm(`Use ${COST} credits to download this video? You have ${wallet.credits}.`)) return false;
    try {
      await fs().runTransaction(db(), async (tx) => {
        const ref = fs().doc(db(), 'wallets', user.uid), w = (await tx.get(ref)).data();
        if (!w || w.credits < COST) throw new Error('Not enough credits.');
        tx.update(ref, { credits: w.credits - COST });
      });
      return true;
    } catch (e) { oops('Could not use your credits')(e); return false; }
  }
  const free = () => !online() || (configKnown && (!config || isAdmin() || unlimited()));

  function renderPlans() {
    const code = $('#payCurrency').value, chosen = document.querySelector('input[name=plan]:checked')?.value || 'starter';
    $('#payPlans').innerHTML = PLANS.map((p) => `<label class="pay-row plan"><input type="radio" name="plan" value="${p.id}" ${p.id === chosen ? 'checked' : ''}> <span><b>${price(p.ngn, code)}</b><br>${what(p)}</span></label>`).join('');
  }
  function openPay() {
    if (!config) return toast('Payments are not set up yet.', 'info');
    render(); renderPlans(); const d = $('#payDialog'); if (!d.open) d.showModal();
  }

  function init() {
    $('#payCurrency').innerHTML = CURRENCIES.map((c) => `<option value="${c[0]}">${esc(c[1])}</option>`).join('');
    $('#payCurrency').addEventListener('change', renderPlans);
    $('#btnBuy').addEventListener('click', openPay);
    $('#payClose').addEventListener('click', () => $('#payDialog').close());
    $('#payForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      let msg = $('#payMsg');
      if (!msg) { msg = document.createElement('p'); msg.id = 'payMsg'; msg.setAttribute('role', 'alert'); $('#paySubmit').before(msg); }
      const tell = (t) => { msg.textContent = t; toast(t, 'info'); };
      msg.textContent = '';
      if (!user || !online()) return tell('Please sign in again, then resend.');
      const sender = $('#paySender').value.trim(), reference = $('#payRef').value.trim();
      if (!sender || reference.length < 6) return tell('Enter the name you paid from and the transaction ID (at least 6 characters).');
      if (mine.some((p) => p.reference === reference)) return tell('You already sent that transaction ID.');
      const btn = $('#paySubmit'); btn.disabled = true; msg.textContent = 'Sending…';
      const slow = setTimeout(() => { msg.textContent = 'Still sending. Your internet is slow. Keep this page open and do not pay again.'; }, 12000);
      try {
        await fs().addDoc(fs().collection(db(), 'payments'), { uid: user.uid, email: user.email || '', plan: document.querySelector('input[name=plan]:checked').value, currency: $('#payCurrency').value, method: $('#payMethod').value, sender, reference, status: 'pending', createdAt: fs().serverTimestamp() });
        $('#payForm').reset(); msg.textContent = ''; $('#payDialog').close();
        toast('Sent! Your credits appear as soon as the owner confirms your payment.', 'ok', 9000);
      } catch (err) { msg.textContent = 'Could not send. Check your internet and try again.'; oops('Could not send your payment details')(err); }
      clearTimeout(slow);
      btn.disabled = false;
    });
    $('#view-admin').addEventListener('click', async (e) => {
      const ok = e.target.closest('[data-ok]'), no = e.target.closest('[data-no]'), b = ok || no; if (!b) return;
      const p = all.find((x) => x.id === (ok ? b.dataset.ok : b.dataset.no)); if (!p) return;
      if (!confirm(ok ? `Has the money from ${p.sender} really arrived? Accepting adds ${what(planById(p.plan))} to ${p.email}.` : `Reject the payment from ${p.sender}?`)) return;
      b.disabled = true;
      try {
        if (ok) await accept(p.id);
        else await fs().updateDoc(fs().doc(db(), 'payments', p.id), { status: 'rejected', decidedAt: fs().serverTimestamp() });
        toast(ok ? 'Accepted. Credits added.' : 'Rejected.', 'ok');
      } catch (err) { oops('That did not work')(err); b.disabled = false; }
    });
    $('#aiForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const url = $('#aiUrl').value.trim().replace(/\/+$/, '');
      if (url && !/^https:\/\/\S+$/.test(url)) return toast('The address must start with https://', 'error');
      try {
        await fs().updateDoc(fs().doc(db(), 'config', 'app'), { aiProxy: url });
        config = { ...config, aiProxy: url }; render();
        toast(url ? 'Saved. Every user can now write stories from their own idea.' : 'AI server removed.', 'ok', 7000);
      } catch (err) { oops('Could not save the address')(err); }
    });
    // the one-time owner setup: after the first submit, config/app exists and this form never shows again
    $('#ownerForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const v = (id) => $(id).value.trim(), email = v('#ownEmail').toLowerCase(), pass = $('#ownPass').value;
      const data = { adminEmail: email, opay: v('#ownOpay'), momo: v('#ownMomo'), payName: v('#ownName') };
      if (!email || pass.length < 6 || !data.payName || !(data.opay || data.momo)) return toast('Fill in email, password (6+ characters), payment name and at least one account.', 'error');
      if (!confirm(`This can only be saved once.\n\nAdmin: ${email}\nOPay: ${data.opay}\nMoMo: ${data.momo}\nName: ${data.payName}\n\nIs everything correct?`)) return;
      const btn = $('#ownSubmit'); btn.disabled = true;
      try {
        const a = backend.fb.auth;
        if (backend.fb.a.currentUser?.email !== email) {
          try { await a.createUserWithEmailAndPassword(backend.fb.a, email, pass); }
          catch (err) { if (err.code !== 'auth/email-already-in-use') throw err; await a.signInWithEmailAndPassword(backend.fb.a, email, pass); }
        }
        const me = backend.fb.a.currentUser;
        await fs().setDoc(fs().doc(db(), 'config', 'app'), { ...data, adminUid: me.uid, createdAt: fs().serverTimestamp() });
        $('#ownerForm').reset();
        await onUser({ uid: me.uid, email: me.email, displayName: me.displayName });
        toast('Saved. You are the owner: the Admin page and the key fields are now open to you.', 'ok', 9000);
      } catch (err) { oops('Setup did not save')(err); }
      btn.disabled = false;
    });
    render();
  }
  return { init, onUser, unlock, free, openPay, isAdmin, aiServer: () => config?.aiProxy || '', shared: () => shared, shareKeys };
}
