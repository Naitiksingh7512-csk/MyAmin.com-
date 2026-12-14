/* MyAmin Owner Command Center — Owner-only operational dashboard and controls.
   The existing admin-guard.js remains the authority gate. This module re-checks
   the immutable Owner identity, app_metadata role, and active DB membership. */
(() => {
  "use strict";
  const OWNER_ID = "24dd2630-4624-46ee-8c54-37b9dc8fcd64";
  const TAB_ID = "myaminCommandCenterTab";
  const PANEL_ID = "myaminCommandCenter";
  const $ = (id) => document.getElementById(id);
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const number = (v) => Number(v || 0).toLocaleString("en-IN");
  const fmtTime = (v) => v ? new Date(v).toLocaleString("en-IN", {dateStyle:"medium",timeStyle:"short"}) : "—";
  const sections = [
    ["applications","Amin applications"],["directory","Amin directory"],["customers","Customers & accounts"],
    ["bookings","Bookings"],["reports","Support & reports"],["commission","Commission"],
    ["payments","Payment records"],["paymentRequests","Amin payment requests"],
    ["content","Announcements & advertisements"],["websiteControls","Website controls"],
    ["team","Team management"],["activity","Activity history"],["adminCard","Owner ID card"]
  ];
  const style = `
  #${PANEL_ID}{--cc-ink:#eaf4ff;--cc-muted:#9eb6ce;--cc-line:#27435f;--cc-panel:#0b1b2e;--cc-blue:#168bd2;color:var(--cc-ink)}
  #${PANEL_ID} .cc-hero{padding:22px;border-radius:20px;background:radial-gradient(circle at 90% 0%,#087fb455,transparent 36%),linear-gradient(130deg,#07172b,#102b48 60%,#08213b);border:1px solid #28618a;box-shadow:0 16px 40px #03132635}
  #${PANEL_ID} .cc-eyebrow{font-size:11px;letter-spacing:2px;font-weight:900;color:#6edaff}
  #${PANEL_ID} h2,#${PANEL_ID} h3{color:inherit}
  #${PANEL_ID} .cc-muted{color:var(--cc-muted);font-size:13px}
  #${PANEL_ID} .cc-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(155px,1fr));gap:12px;margin:16px 0}
  #${PANEL_ID} .cc-card{padding:16px;border:1px solid var(--cc-line);border-radius:15px;background:linear-gradient(145deg,#10243a,#0b1b2e);min-width:0}
  #${PANEL_ID} .cc-card small{display:block;color:var(--cc-muted);font-size:12px}
  #${PANEL_ID} .cc-card strong{display:block;font-size:27px;line-height:1.2;margin-top:8px;overflow-wrap:anywhere}
  #${PANEL_ID} .cc-layout{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:14px;margin-top:14px}
  #${PANEL_ID} .cc-box{padding:17px;border:1px solid var(--cc-line);border-radius:16px;background:var(--cc-panel)}
  #${PANEL_ID} .cc-row{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 0;border-bottom:1px solid #ffffff12}
  #${PANEL_ID} .cc-row:last-child{border-bottom:0}
  #${PANEL_ID} .cc-status{font-size:11px;font-weight:800;border-radius:30px;padding:5px 9px;background:#123b37;color:#8af0c6;white-space:nowrap}
  #${PANEL_ID} .cc-status.warn{background:#49351b;color:#ffd18a}
  #${PANEL_ID} .cc-status.bad{background:#4a2630;color:#ffb3bf}
  #${PANEL_ID} .cc-actions{display:flex;flex-wrap:wrap;gap:8px;margin-top:14px}
  #${PANEL_ID} .cc-btn{border:1px solid #3984b6;background:#0d4269;color:#eff9ff;border-radius:10px;padding:9px 12px;font-weight:750}
  #${PANEL_ID} .cc-btn.secondary{background:#13283d;border-color:#38516b}
  #${PANEL_ID} .cc-foot{font-size:12px;color:var(--cc-muted);margin-top:14px}
  #${PANEL_ID} .cc-clickable{display:block;width:100%;text-align:left;color:inherit;font:inherit;cursor:pointer}
  #${PANEL_ID} .cc-clickable:hover{border-color:#55b9f5;box-shadow:0 0 0 1px #168bd255,0 10px 28px #0005;transform:translateY(-1px)}
  #${PANEL_ID} tr[data-cc-row]{cursor:pointer}
  #${PANEL_ID} tr[data-cc-row]:hover{background:#164365}
  #${PANEL_ID} .cc-detail-overlay{position:fixed;inset:0;z-index:99999;background:#020914d9;display:flex;align-items:center;justify-content:center;padding:14px}
  #${PANEL_ID} .cc-detail-dialog{width:min(900px,100%);max-height:88vh;overflow:auto;background:#0a1b2d;border:1px solid #3479a8;border-radius:18px;padding:18px;box-shadow:0 24px 80px #000b}
  #${PANEL_ID} .cc-detail-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:9px}
  #${PANEL_ID} .cc-detail-field{padding:11px;border:1px solid #284760;border-radius:10px;background:#0d2439;min-width:0}
  #${PANEL_ID} .cc-detail-field small{display:block;color:#9eb6ce;font-size:11px;margin-bottom:5px}
  #${PANEL_ID} .cc-detail-field div{overflow-wrap:anywhere;white-space:pre-wrap;font-size:13px}
  #${PANEL_ID} .cc-detail-section{margin:16px 0 8px;color:#78d6ff;font-weight:800}
  
  #${PANEL_ID} .cc-sheet-toolbar{display:flex;flex-wrap:wrap;gap:9px;align-items:center;margin:12px 0}
  #${PANEL_ID} #ccTableSearch{flex:1 1 220px;min-width:180px;padding:10px 12px;border:1px solid #38516b;border-radius:10px;background:#07172b;color:#eff9ff}
  #${PANEL_ID} .cc-sheet-wrap{max-height:62vh;overflow:auto;border:1px solid #38516b;border-radius:12px;background:#07172b}
  #${PANEL_ID} .cc-sheet{border-collapse:separate;border-spacing:0;min-width:100%;width:max-content;font-size:12px}
  #${PANEL_ID} .cc-sheet th{position:sticky;top:0;z-index:2;background:#173956;color:#d9efff;border-bottom:1px solid #47718f;white-space:nowrap}
  #${PANEL_ID} .cc-sheet td{max-width:320px;min-width:90px;padding:9px 11px;border-bottom:1px solid #213b53;border-right:1px solid #1a3046;color:#e6f2ff;white-space:pre-wrap;overflow-wrap:anywhere;vertical-align:top}
  #${PANEL_ID} .cc-sheet .cc-rownum{position:sticky;left:0;z-index:1;min-width:48px;max-width:48px;background:#102a42;color:#8fb5d3;text-align:right}
  #${PANEL_ID} .cc-sheet th.cc-rownum{z-index:3;background:#214a6a}
  #${PANEL_ID} .cc-sheet tbody tr:nth-child(even){background:#0b2034}
  #${PANEL_ID} .cc-sheet tbody tr:hover{background:#174365}
  #${PANEL_ID} .cc-sheet td.cc-rownum{background:#102a42}
  @media(max-width:560px){#${PANEL_ID} .cc-hero{padding:17px}#${PANEL_ID} .cc-card strong{font-size:23px}}
  `;
  function openSection(id) {
    const target = $(id);
    if (!target) return;
    document.querySelectorAll("main section[id]").forEach(s => s.classList.toggle("hidden", s !== target));
    document.querySelectorAll(".tab").forEach(t => t.classList.toggle("active", t.dataset.tab === id));
    const labels = {myaminCommandCenter:"Owner Command Center"};
    const title = $("pageTitle");
    if (title) title.textContent = labels[id] || (document.querySelector('.tab[data-tab="'+id+'"]')?.textContent.trim() || "Administration");
    target.scrollIntoView({behavior:"smooth",block:"start"});
  }
  function renderBase() {
    if ($(TAB_ID) || !document.querySelector("nav.tabs")) return;
    const nav = document.querySelector("nav.tabs");
    const tab = document.createElement("button");
    tab.id = TAB_ID; tab.type = "button"; tab.className = "tab";
    tab.dataset.tab = PANEL_ID; tab.textContent = "⚡ Owner Command Center";
    tab.addEventListener("click", () => { openSection(PANEL_ID); refresh(); tableOffset=0; loadTable(); });
    nav.insertBefore(tab, nav.children[1] || null);
    const panel = document.createElement("section");
    panel.id = PANEL_ID; panel.className = "panel hidden";
    panel.innerHTML = `
      <div class="cc-hero">
        <div class="cc-eyebrow">MYAMIN.COM · OWNER ONLY</div>
        <h2 style="margin:7px 0 5px">Advanced Command Center</h2>
        <p class="cc-muted" style="margin:0">यह Owner का मुख्य control dashboard है। यहाँ से आप वेबसाइट का हाल, Amin applications, bookings, payments, team और database records देख सकते हैं। नीचे दिए गए हर बड़े number पर tap करके उससे जुड़े records खोलें।</p>
        <div class="cc-actions"><button class="cc-btn" id="ccRefresh" type="button">↻ Refresh live status</button><span class="cc-status" id="ccConnection">Checking secure session…</span></div>
      </div>
      <div class="cc-box" style="margin:14px 0"><h3 style="margin-top:0">इसे कैसे इस्तेमाल करें? · Quick guide</h3><ol style="margin:8px 0 8px 20px;line-height:1.8"><li><strong>Refresh live status:</strong> Supabase से नए counts और status लाता है।</li><li><strong>ऊपर के number cards:</strong> किसी card पर tap करें; संबंधित table records खुलेंगे।</li><li><strong>Owner Data Explorer:</strong> table चुनें → Load records दबाएँ → search करें → किसी row पर tap करके पूरी जानकारी देखें।</li><li><strong>Excel:</strong> Export ALL rows · Excel CSV से चुनी हुई पूरी table Excel में खोलें। Export all tables · JSON से सभी Owner-visible tables का backup-style data export करें।</li><li><strong>Live Operations Control:</strong> Bookings, payment requests और support tickets के status बदलें। हर बदलाव audit log में दर्ज होता है।</li><li><strong>Website Settings:</strong> केवल वही settings बदलें जिनकी key और value आपको समझ में आती हो।</li></ol><p class="cc-muted" style="margin:0">ध्यान दें: यह dashboard database export देता है, पूर्ण database backup या one-click restore नहीं। Password और authentication secrets कभी export नहीं होते।</p></div>
      <div class="cc-grid" id="ccMetrics"><div class="cc-card"><small>Dashboard status</small><strong>Loading…</strong></div></div>
      <div class="cc-layout">
        <div class="cc-box"><h3 style="margin-top:0">Website operations</h3><div id="ccOperations" class="cc-muted">Loading…</div></div>
        <div class="cc-box"><h3 style="margin-top:0">Security watch</h3><div id="ccSecurity"></div></div>
        <div class="cc-box"><h3 style="margin-top:0">Administration modules</h3><div id="ccModules"></div></div>
        <div class="cc-box"><h3 style="margin-top:0">Platform & backup readiness</h3><div id="ccPlatform"></div></div><div class="cc-box" style="grid-column:1/-1"><h3 style="margin-top:0">Complete database inventory · 25 tables</h3><p class="cc-muted">Live counts from the secure Owner backend. Authentication credentials and token hashes are never exposed.</p><div id="ccInventory" class="cc-grid"></div></div>
      <div class="cc-box" style="grid-column:1/-1"><h3 style="margin-top:0">Owner data explorer · all 25 tables</h3><p class="cc-muted">Owner-only, server-side paginated records. Personal information and user-submitted content are confidential. Credential hashes and live call signaling payloads are excluded.</p><div class="cc-sheet-toolbar"><select id="ccTableSelect" style="min-width:220px;padding:9px;border-radius:9px;background:#07172b;color:white;border:1px solid #38516b"><option value="admin_audit_logs">Audit logs · All activity</option><option value="user_profiles">User profiles</option><option value="amin_profiles">Amin profiles</option><option value="bookings">Bookings</option><option value="payment_records">Payment records</option><option value="amin_payment_requests">Amin payment requests</option><option value="support_tickets">Support tickets</option><option value="support_ticket_messages">Support messages</option><option value="notifications">Notifications</option><option value="admin_team_members">Admin team members</option><option value="team_member_tasks">Team tasks</option><option value="team_attendance">Team attendance</option><option value="admin_announcements">Announcements & ads</option><option value="admin_settings">Website settings</option><option value="user_addresses">Customer addresses</option><option value="service_categories">Service categories</option><option value="amin_reviews">Amin reviews</option><option value="amin_favorites">Amin favorites</option><option value="booking_calls">Booking calls</option><option value="booking_call_signals">Call signals (metadata)</option><option value="booking_messages">Booking messages</option><option value="ai_conversations">AI conversations</option><option value="ai_messages">AI messages</option><option value="ai_usage_daily">AI daily usage</option><option value="customer_signup_attempts">Signup attempts (hashed IP)</option></select><input id="ccTableSearch" type="search" placeholder="Search loaded rows / columns…" aria-label="Search loaded table rows"><button class="cc-btn" id="ccLoadTable" type="button">Load records</button><button class="cc-btn secondary" id="ccPrevPage" type="button">Previous</button><button class="cc-btn secondary" id="ccNextPage" type="button">Next</button><button class="cc-btn secondary" id="ccExportTable" type="button">Export current page CSV</button><button class="cc-btn" id="ccExportAllTable" type="button">Export ALL rows · Excel CSV</button><button class="cc-btn secondary" id="ccPrintAllTable" type="button">Print ALL rows</button><button class="cc-btn secondary" id="ccExportAll" type="button">Export all tables · JSON</button></div><div id="ccTableStatus" class="cc-muted" style="margin-top:12px">Choose a table and press Load records.</div><div id="ccBackupStatus" class="cc-muted" style="margin-top:7px"></div><div id="ccTableData" class="table-wrap" style="margin-top:12px"></div></div>
      <div class="cc-box" style="grid-column:1/-1"><h3 style="margin-top:0">Live Operations Control · Bookings, Payments & Support</h3><p class="cc-muted">These actions update Supabase and create audit events. Payment status is an administrative record only; it does not confirm settlement with a bank or payment gateway.</p><div class="cc-actions"><select id="ccOpsTable" style="min-width:220px;padding:9px;border-radius:9px;background:#07172b;color:white;border:1px solid #38516b"><option value="bookings">Bookings</option><option value="amin_payment_requests">Amin payment requests</option><option value="payment_records">Payment records</option><option value="support_tickets">Support tickets</option></select><button class="cc-btn" id="ccLoadOps" type="button">Load latest records</button></div><div id="ccOpsStatus" class="cc-muted" style="margin-top:12px">Select an operational area and load records.</div><div id="ccOpsRows" style="margin-top:12px"></div></div>
      <div class="cc-box" style="grid-column:1/-1"><h3 style="margin-top:0">Website Settings · Owner editor</h3><p class="cc-muted">Save a setting to the Supabase admin_settings table. Use valid JSON for the value, for example true, 25, or "Maintenance notice". Existing site modules may require their own supported setting keys.</p><div class="cc-actions"><input id="ccSettingKey" maxlength="60" placeholder="setting_key" style="flex:1;min-width:150px;padding:9px;border-radius:9px;border:1px solid #38516b;background:#07172b;color:white"><input id="ccSettingValue" placeholder='JSON value, e.g. "hello" or true' style="flex:2;min-width:200px;padding:9px;border-radius:9px;border:1px solid #38516b;background:#07172b;color:white"><button class="cc-btn" id="ccSaveSetting" type="button">Save setting</button></div><div id="ccSettingStatus" class="cc-muted" style="margin-top:8px"></div></div>
      <div class="cc-box" style="grid-column:1/-1"><h3 style="margin-top:0">Owner account operations</h3><p class="cc-muted">Secure server-side account controls. Blocking an account prevents sign-in; it does not delete user data.</p><div class="cc-actions"><input id="ccAccountSearch" type="search" placeholder="Search name, phone or district" style="flex:1;min-width:180px;padding:9px;border-radius:9px;border:1px solid #38516b;background:#07172b;color:white"><button class="cc-btn" id="ccLoadAccounts" type="button">Load accounts</button></div><div id="ccAccounts" class="cc-muted" style="margin-top:12px">Press Load accounts to view customer and Amin account records.</div><form id="ccNoticeForm" style="display:none;margin-top:16px;padding-top:14px;border-top:1px solid #27435f"><strong id="ccNoticeRecipient">Send account notification</strong><input id="ccNoticeUserId" type="hidden"><input id="ccNoticeTitle" maxlength="100" required placeholder="Notification title" style="display:block;width:100%;margin-top:8px;padding:10px;border-radius:9px;border:1px solid #38516b;background:#07172b;color:white"><textarea id="ccNoticeMessage" maxlength="1200" required placeholder="Write a message…" style="display:block;width:100%;margin-top:8px;padding:10px;border-radius:9px;border:1px solid #38516b;background:#07172b;color:white"></textarea><div class="cc-actions"><button class="cc-btn" type="submit">Send notification</button><button class="cc-btn secondary" id="ccNoticeCancel" type="button">Cancel</button></div></form></div>
      </div>
      <div id="ccDetailOverlay" class="cc-detail-overlay" style="display:none" role="dialog" aria-modal="true" aria-labelledby="ccDetailTitle"><div class="cc-detail-dialog"><div class="cc-row" style="align-items:center"><div><div class="cc-eyebrow">OWNER SECURE RECORD VIEW</div><h2 id="ccDetailTitle" style="margin:5px 0">Record details</h2></div><button class="cc-btn secondary" id="ccDetailClose" type="button">Close ✕</button></div><div id="ccDetailContent" style="margin-top:14px"></div></div></div>
      <p class="cc-foot" id="ccUpdated">Live database metrics are loaded only after Owner verification. No secrets, payment credentials, or customer message bodies are displayed here.</p>`;
    const overview = $("overview");
    if (overview?.parentNode) overview.insertAdjacentElement("afterend", panel);
    else document.querySelector("main.wrap")?.appendChild(panel);
    const st = document.createElement("style"); st.textContent = style; document.head.appendChild(st);
    $("ccRefresh")?.addEventListener("click", refresh);
    $("ccDetailClose")?.addEventListener("click",closeDetails);
    $("ccDetailOverlay")?.addEventListener("click",ev=>{if(ev.target.id==="ccDetailOverlay")closeDetails();});
    document.addEventListener("keydown",ev=>{if(ev.key==="Escape")closeDetails();});
    $(PANEL_ID)?.addEventListener("click",ev=>{
      const b=ev.target.closest("[data-cc-table]");
      if(!b||!b.dataset.ccTable)return;
      $("ccTableSelect").value=b.dataset.ccTable;tableOffset=0;loadTable();
      $("ccTableData").scrollIntoView({behavior:"smooth",block:"nearest"});
    });
  }
  async function verifyOwner(client) {
    const {data:{user},error} = await client.auth.getUser();
    if (error) throw error;
    if (!user || user.id !== OWNER_ID || user.app_metadata?.role !== "admin") throw new Error("Owner identity verification failed.");
    const {data:member,error:memberError} = await client.from("admin_team_members").select("role,status").eq("user_id",OWNER_ID).maybeSingle();
    if (memberError) throw memberError;
    if (member?.role !== "admin" || member?.status !== "active") throw new Error("Owner Admin membership is not active.");
    return user;
  }
  async function count(client, table, filters=[]) {
    let q = client.from(table).select("*",{count:"exact",head:true});
    for (const [method,args] of filters) q = q[method](...args);
    const {count,error} = await q;
    if (error) throw error;
    return count || 0;
  }
  const CARD_TABLES={"Registered accounts":"user_profiles","Amin applications":"amin_profiles","Bookings":"bookings","Support tickets":"support_tickets","Payment records":"payment_records","Team members":"admin_team_members","Notifications":"notifications","Audit events":"admin_audit_logs","Payment requests":"amin_payment_requests","Published content":"admin_announcements","Team tasks":"team_member_tasks","Service categories":"service_categories"};
  const card = (label,value,sub="Live Supabase count",table=CARD_TABLES[label]) => '<button type="button" class="cc-card cc-clickable" data-cc-table="'+esc(table||"")+'"><small>'+esc(label)+'</small><strong>'+number(value)+'</strong><small>'+esc(sub)+' · Tap to view records</small></button>';
  const row = (label,status,kind="") => '<div class="cc-row"><span>'+esc(label)+'</span><span class="cc-status '+kind+'">'+esc(status)+'</span></div>';
  function moduleRows() {
    $("ccModules").innerHTML = sections.map(([id,label]) => '<div class="cc-row"><span>'+esc(label)+'</span><button class="cc-btn secondary" type="button" data-cc-open="'+esc(id)+'">Open</button></div>').join("");
    $("ccModules").querySelectorAll("[data-cc-open]").forEach(b => b.addEventListener("click",()=>openSection(b.dataset.ccOpen)));
  }
  async function refresh() {
    const client = window.myAminSupabase;
    const connection = $("ccConnection");
    if (!client) { if(connection){connection.textContent="Supabase client unavailable";connection.className="cc-status bad";} return; }
    if (connection) {connection.textContent="Verifying Owner…";connection.className="cc-status warn";}
    try {
      await verifyOwner(client);
      const overview = await ownerAction({action:"overview"});
      const data = overview.counts || {};
      const tables = Object.keys(data);
      $("ccMetrics").innerHTML =
        card("Registered accounts",data.user_profiles,"Customer/Amin profile rows")+
        card("Amin applications",data.amin_profiles,"All application statuses")+
        card("Bookings",data.bookings,"All booking statuses")+
        card("Support tickets",data.support_tickets,"Customer support records")+
        card("Payment records",data.payment_records,"Submitted records; not bank-verified")+
        card("Team members",data.admin_team_members,"Includes active/blocked records")+
        card("Notifications",data.notifications,"All stored notifications")+
        card("Audit events",data.admin_audit_logs,"Server-side audit log rows")+
        card("Payment requests",data.amin_payment_requests,"Amin payment requests")+
        card("Published content",data.admin_announcements,"Announcements, links & ads")+
        card("Team tasks",data.team_member_tasks,"Assigned work items")+
        card("Service categories",data.service_categories,"Configured service types");
      $("ccOperations").innerHTML =
        row("Supabase database","Connected · live counts loaded")+
        row("Owner identity and membership","Verified for this session")+
        row("Tables with live counts",tables.length+" tables")+
        row("Data Explorer","Select table → Load records")+
        row("Excel export","CSV for selected table · JSON for all tables")+
        row("Full backup / one-click restore","Not available in this dashboard","warn");
      $("ccSecurity").innerHTML =
        row("Owner-only access","Verified for this session")+
        row("Password visibility","Passwords are hashed; never readable")+
        row("Auth leaked-password protection","Disabled in Supabase settings","warn")+
        row("Database security review","Security Advisor warnings need review","warn")+
        row("Sensitive credential export","Excluded from Owner exports");
      $("ccPlatform").innerHTML =
        row("Live database counts","Loaded from Supabase")+
        row("Realtime updates","Runtime delivery test pending","warn")+
        row("Automated backup schedule","Not verified","warn")+
        row("Restore drill","Not performed","warn")+
        row("Payment settlement","Website records do not verify bank settlement","warn");
      $("ccInventory").innerHTML = tables.map(t=>card(t.replaceAll("_"," "),data[t],data[t]==="server-only"?"Restricted server-side table":"Secure backend row count",t)).join("");
      $("ccUpdated").textContent = "Last refreshed: "+fmtTime(new Date().toISOString())+". Counts are retrieved through the Owner-verified Edge Function.";
      if (connection) {connection.textContent="Owner verified · Supabase live";connection.className="cc-status";}
      moduleRows();
    } catch (error) {
      if (connection) {connection.textContent="Secure check failed";connection.className="cc-status bad";}
      $("ccMetrics").innerHTML = '<div class="cc-card"><small>Command Center unavailable</small><strong style="font-size:18px">Access check failed</strong><small>'+esc(error.message||"Unknown error")+'</small></div>';
      $("ccOperations").textContent = "Live metrics were not loaded.";
      $("ccSecurity").textContent = "Security status unavailable.";
      $("ccPlatform").textContent = "Platform status unavailable.";
    }
  }

  function showDetails(title,data) {
    const overlay=$("ccDetailOverlay"),content=$("ccDetailContent");
    if(!overlay||!content)return;
    $("ccDetailTitle").textContent=title;
    const field=(key,value)=>'<div class="cc-detail-field"><small>'+esc(String(key).replaceAll("_"," "))+'</small><div>'+esc(value===null||value===undefined||value===""?"—":typeof value==="object"?JSON.stringify(value,null,2):String(value))+'</div></div>';
    const section=(name,html)=>'<div class="cc-detail-section">'+esc(name.replaceAll("_"," "))+'</div>'+html;
    const renderObject=(obj)=>'<div class="cc-detail-grid">'+Object.entries(obj||{}).map(([k,v])=>field(k,v)).join("")+'</div>';
    if(Array.isArray(data)){
      content.innerHTML=data.map((item,i)=>section("Related record "+(i+1),item&&typeof item==="object"?renderObject(item):field("value",item))).join("");
    } else if(data&&typeof data==="object"&&Object.values(data).some(v=>Array.isArray(v)||(v&&typeof v==="object"))){
      content.innerHTML=Object.entries(data).map(([key,value])=>{
        if(Array.isArray(value))return section(key,value.length?value.map((item,i)=>'<div class="cc-card" style="margin:8px 0"><small>Record '+(i+1)+'</small>'+(item&&typeof item==="object"?renderObject(item):field("value",item))+'</div>').join(""):'<div class="cc-muted">No records found.</div>');
        if(value&&typeof value==="object")return section(key,renderObject(value));
        return section(key,renderObject({[key]:value}));
      }).join("");
    } else content.innerHTML=section("Record information",renderObject(data||{}));
    overlay.style.display="flex";
  }
  function closeDetails(){const overlay=$("ccDetailOverlay");if(overlay)overlay.style.display="none";}
  async function ownerAction(body) {
    const client = window.myAminSupabase;
    if (!client) throw new Error("Supabase client unavailable");
    const {data,error} = await client.functions.invoke("owner-control-center",{body});
    if (error) throw error;
    if (!data?.success) throw new Error(data?.error || "Owner operation failed");
    return data;
  }
  function renderAccounts(accounts) {
    const box=$("ccAccounts");
    if (!accounts.length) { box.textContent="No matching accounts."; return; }
    box.innerHTML=accounts.map(a=>{
      const amin=a.amin;
      const blocked=a.account_status==="blocked";
      return '<article class="cc-card" style="margin:10px 0"><div class="cc-row"><div><strong style="font-size:16px">'+esc(a.full_name||"Unnamed account")+'</strong><small>'+esc(a.account_type||"customer")+' · '+esc(a.district||"District not set")+'</small><small>'+esc(a.phone||"Phone not set")+' · '+esc(a.id)+'</small></div><span class="cc-status '+(blocked?"bad":"")+'">'+esc(a.account_status||"unknown")+'</span></div>'+
      (amin?'<div class="cc-row"><span>Amin ID '+esc(amin.profile_uid)+' · '+esc(amin.approval_status)+'</span><span class="cc-muted">'+esc(amin.display_name)+'</span></div>':'')+
      '<div class="cc-actions"><button class="cc-btn '+(blocked?"":"secondary")+'" type="button" data-account-status="'+esc(a.id)+'" data-next-status="'+(blocked?"active":"blocked")+'">'+(blocked?"Reactivate account":"Block account")+'</button>'+
      (amin&&amin.approval_status==="pending"?'<button class="cc-btn" type="button" data-amin-approval="'+esc(amin.profile_uid)+'" data-next-approval="approved">Approve Amin</button><button class="cc-btn secondary" type="button" data-amin-approval="'+esc(amin.profile_uid)+'" data-next-approval="rejected">Reject Amin</button>':'')+
      '<button class="cc-btn secondary" type="button" data-account-detail="'+esc(a.id)+'">View full account information</button><button class="cc-btn secondary" type="button" data-notice-user="'+esc(a.id)+'" data-notice-name="'+esc(a.full_name||"Account")+'">Send notice</button></div></article>';
    }).join("");
    box.querySelectorAll("[data-account-detail]").forEach(b=>b.addEventListener("click",async()=>{
      b.disabled=true;try{const data=await ownerAction({action:"account_detail",user_id:b.dataset.accountDetail});showDetails("Registered account · Full information",data.account||data);}
      catch(err){notify("Account details could not be loaded: "+(err.message||"Unknown error"));}finally{b.disabled=false;}
    }));
    box.querySelectorAll("[data-account-status]").forEach(b=>b.addEventListener("click",async()=>{
      const status=b.dataset.nextStatus;
      if(!confirm((status==="blocked"?"Block":"Reactivate")+" this account?"))return;
      b.disabled=true;try{await ownerAction({action:"set_account_status",user_id:b.dataset.accountStatus,status});await loadAccounts();notify("Account status updated.");}catch(e){notify("Account update failed: "+(e.message||"Unknown error"));b.disabled=false;}
    }));
    box.querySelectorAll("[data-amin-approval]").forEach(b=>b.addEventListener("click",async()=>{
      const status=b.dataset.nextApproval;
      if(!confirm((status==="approved"?"Approve":"Reject")+" this Amin profile?"))return;
      b.disabled=true;try{await ownerAction({action:"set_amin_approval",profile_uid:b.dataset.aminApproval,status});await loadAccounts();notify("Amin approval status updated.");}catch(e){notify("Amin update failed: "+(e.message||"Unknown error"));b.disabled=false;}
    }));
    box.querySelectorAll("[data-notice-user]").forEach(b=>b.addEventListener("click",()=>{
      $("ccNoticeUserId").value=b.dataset.noticeUser;
      $("ccNoticeRecipient").textContent="Send notification to "+b.dataset.noticeName;
      $("ccNoticeForm").style.display="block";$("ccNoticeTitle").focus();
    }));
  }
  async function loadAccounts() {
    const box=$("ccAccounts");box.textContent="Loading accounts securely…";
    try {
      const data=await ownerAction({action:"list_accounts",limit:100,offset:0,query:$("ccAccountSearch").value.trim()});
      renderAccounts(data.accounts||[]);
    } catch(e) { box.textContent="Account controls unavailable: "+(e.message||"Owner Edge Function not deployed yet."); }
  }
  let tableOffset=0, currentTableRows=[], currentTableColumns=[], currentTableTotal=0;
  function renderTableRows(){
    const table=$("ccTableSelect").value,status=$("ccTableStatus"),box=$("ccTableData");
    const query=($("ccTableSearch")?.value||"").trim().toLocaleLowerCase("en-IN");
    const visible=currentTableRows.map((row,index)=>({row,index})).filter(({row})=>!query||currentTableColumns.some(col=>String(row[col]===null||row[col]===undefined?"":typeof row[col]==="object"?JSON.stringify(row[col]):row[col]).toLocaleLowerCase("en-IN").includes(query)));
    status.textContent=table+" · "+number(currentTableTotal)+" total records · page "+number(Math.floor(tableOffset/50)+1)+" · showing "+(currentTableRows.length?tableOffset+1:0)+"–"+(tableOffset+currentTableRows.length)+(query?" · "+number(visible.length)+" matching loaded rows":"");
    if(!visible.length){box.innerHTML='<div class="cc-muted" style="padding:20px">'+(query?"No matching rows on this page. Clear search or load another page.":"No records in this page.")+'</div>';return;}
    const cell=v=>esc(v===null||v===undefined?"—":typeof v==="object"?JSON.stringify(v):String(v));
    box.innerHTML='<div class="cc-sheet-wrap"><table class="cc-sheet"><thead><tr><th class="cc-rownum">#</th>'+currentTableColumns.map(col=>'<th>'+esc(col)+'</th>').join("")+'</tr></thead><tbody>'+visible.map(({row,index})=>'<tr data-cc-row="'+index+'" tabindex="0" title="Tap to open full record"><td class="cc-rownum">'+number(tableOffset+index+1)+'</td>'+currentTableColumns.map(col=>'<td>'+cell(row[col])+'</td>').join("")+'</tr>').join("")+'</tbody></table></div>';
    box.querySelectorAll("[data-cc-row]").forEach(tr=>{
      const open=async()=>{
        const record=currentTableRows[Number(tr.dataset.ccRow)];
        try{
          if(table==="user_profiles"&&record.id){const detail=await ownerAction({action:"account_detail",user_id:record.id});showDetails("Registered account · Full information",detail.account||detail);}
          else if(["amin_profiles","bookings","payment_records","amin_payment_requests","support_tickets"].includes(table)&&record.id){const detail=await ownerAction({action:"record_detail",table,record_id:record.id});showDetails(table.replaceAll("_"," ")+" · Full information",detail.detail||detail);}
          else showDetails(table+" · Record details",record);
        }catch(err){notify("Full record details could not be loaded: "+(err.message||"Unknown error"));}
      };
      tr.addEventListener("click",open);
      tr.addEventListener("keydown",ev=>{if(ev.key==="Enter"||ev.key===" "){ev.preventDefault();open();}});
    });
  }
  async function loadTable(){
    const table=$("ccTableSelect").value,status=$("ccTableStatus"),box=$("ccTableData");
    status.textContent="Loading secure records…";box.innerHTML="";
    try{
      const result=await ownerAction({action:"list_table",table,limit:50,offset:tableOffset});
      currentTableRows=result.rows||[];currentTableColumns=result.columns||[];currentTableTotal=result.total||0;
      renderTableRows();
    }catch(e){status.textContent="Data could not be loaded: "+(e.message||"Unknown error");}
  }
  async function exportAllTables() {
    const btn=$("ccExportAll"), status=$("ccBackupStatus");
    if(!confirm("Export all Owner-visible records from the 25 database tables as one JSON file? This can contain confidential customer, Amin, booking and payment information. Store it securely."))return;
    btn.disabled=true;const snapshot={product:"MyAmin.com Owner Data Export",exported_at:new Date().toISOString(),scope:"All 25 Owner-visible public tables; server allowlist excludes credential hashes and live call signaling payloads",tables:{}};
    try {
      const tables=Array.from($("ccTableSelect").options).map(o=>o.value);
      for(let i=0;i<tables.length;i++){
        const table=tables[i],first=await ownerAction({action:"list_table",table,limit:100,offset:0});
        const rows=[...(first.rows||[])];const total=Number(first.total||0);
        for(let offset=100;offset<total;offset+=100){
          const page=await ownerAction({action:"list_table",table,limit:100,offset});
          rows.push(...(page.rows||[]));
        }
        snapshot.tables[table]={total:rows.length,columns:first.columns||[],rows};
        status.textContent="Exporting "+(i+1)+"/"+tables.length+" · "+table+" · "+number(rows.length)+" records";
      }
      const blob=new Blob([JSON.stringify(snapshot,null,2)],{type:"application/json;charset=utf-8"});
      const url=URL.createObjectURL(blob),a=document.createElement("a");
      a.href=url;a.download="myamin-owner-export-"+new Date().toISOString().slice(0,10)+".json";
      document.body.appendChild(a);a.click();a.remove();URL.revokeObjectURL(url);
      status.textContent="Export complete: "+tables.length+" tables · "+number(Object.values(snapshot.tables).reduce((n,t)=>n+t.total,0))+" records. This export does not include Auth credentials, storage file bytes, database schema, or a one-click restore package.";
      try{await ownerAction({action:"record_export",table_count:tables.length,record_count:Object.values(snapshot.tables).reduce((n,t)=>n+t.total,0)});}catch(_){}
    } catch(e){status.textContent="Export stopped: "+(e.message||"Unknown error")+". No complete export file was generated.";}
    finally{btn.disabled=false;}
  }
  async function fetchAllOwnerTable(table,onProgress=()=>{}){const rows=[];let offset=0,total=null;while(total===null||offset<total){const page=await ownerAction({action:"list_table",table,limit:1000,offset});if(!page||!Array.isArray(page.rows))throw new Error(page?.error||("Could not export "+table));total=Number(page.total||0);rows.push(...page.rows);offset+=page.rows.length;onProgress(rows.length,total);if(!page.rows.length||offset>=total)break;}return rows;}
  async function exportAllSelectedTable(){const b=$("ccExportAllTable"),table=$("ccTableSelect").value;b.disabled=true;try{const rows=await fetchAllOwnerTable(table,(n,t)=>b.textContent="Exporting "+number(n)+" / "+number(t));if(!rows.length)throw new Error("No records found.");const keys=[...new Set(rows.flatMap(r=>Object.keys(r)))],q=v=>'"'+String(v==null?"":typeof v==="object"?JSON.stringify(v):v).replace(/"/g,'""')+'"',csv=[keys.map(q).join(","),...rows.map(r=>keys.map(k=>q(r[k])).join(","))].join("\r\n"),blob=new Blob(["\\ufeff",csv],{type:"text/csv;charset=utf-8"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="myamin-"+table+"-ALL-"+rows.length+"-records.csv";document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1500);notify(number(rows.length)+" records exported for Excel.");}catch(e){notify("Export failed: "+(e.message||"Unknown error"));}finally{b.disabled=false;b.textContent="Export ALL rows · Excel CSV";}}
  async function printAllSelectedTable(){const b=$("ccPrintAllTable"),table=$("ccTableSelect").value,p=window.open("","_blank");if(!p){notify("Allow pop-ups to print the full report.");return;}b.disabled=true;try{const rows=await fetchAllOwnerTable(table,(n,t)=>b.textContent="Preparing "+number(n)+" / "+number(t)),cols=[...new Set(rows.flatMap(r=>Object.keys(r)))],s=v=>String(v==null?"":typeof v==="object"?JSON.stringify(v):v).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));p.document.open();p.document.write('<!doctype html><html><head><meta charset="utf-8"><title>MyAmin '+s(table)+' report</title><style>body{font:11px Arial;margin:16px;color:#17243a}table{border-collapse:collapse;width:100%;font-size:9px}th,td{border:1px solid #ccd5e2;padding:5px;text-align:left;overflow-wrap:anywhere}th{background:#eef2f8}thead{display:table-header-group}tr{break-inside:avoid}@page{margin:10mm}</style></head><body><h2>MyAmin · '+s(table)+' — Complete Report</h2><p>'+number(rows.length)+' records · '+new Date().toLocaleString()+'</p><table><thead><tr>'+cols.map(c=>'<th>'+s(c)+'</th>').join("")+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+cols.map(c=>'<td>'+s(r[c])+'</td>').join("")+'</tr>').join("")+'</tbody></table><script>window.onload=()=>window.print()<\\/script></body></html>');p.document.close();}catch(e){p.close();notify("Print failed: "+(e.message||"Unknown error"));}finally{b.disabled=false;b.textContent="Print ALL rows";}}
  function exportTableCsv() {
    if(!currentTableRows.length){notify("Load records before exporting.");return;}
    const quote=v=>'"'+String(v===null||v===undefined?"":typeof v==="object"?JSON.stringify(v):v).replace(/"/g,'""')+'"';
    const csv=[currentTableColumns.map(quote).join(","),...currentTableRows.map(r=>currentTableColumns.map(c=>quote(r[c])).join(","))].join("\r\n");
    const blob=new Blob(["\ufeff",csv],{type:"text/csv;charset=utf-8"});
    const url=URL.createObjectURL(blob),a=document.createElement("a");
    a.href=url;a.download="myamin-"+$("ccTableSelect").value+"-page-"+(Math.floor(tableOffset/50)+1)+".csv";
    document.body.appendChild(a);a.click();a.remove();URL.revokeObjectURL(url);
  }
  const OP_STATUS = {
    bookings:["pending","confirmed","in_progress","completed","cancelled"],
    amin_payment_requests:["requested","submitted","verified","rejected","cancelled"],
    payment_records:["pending","submitted","verified","failed","refunded"],
    support_tickets:["open","in_progress","resolved","closed"]
  };
  async function loadOps() {
    const table=$("ccOpsTable").value, status=$("ccOpsStatus"), box=$("ccOpsRows");
    status.textContent="Loading latest "+table.replaceAll("_"," ")+"…";box.innerHTML="";
    try {
      const r=await ownerAction({action:"list_table",table,limit:50,offset:0});
      const cols=r.columns||[], rows=r.rows||[];
      status.textContent=number(r.total||0)+" total records · latest "+rows.length+" shown";
      if(!rows.length){box.textContent="No records found.";return;}
      const label=(v)=>esc(v===null||v===undefined?"—":typeof v==="object"?JSON.stringify(v):String(v));
      box.innerHTML=rows.map(rec=>{
        const id=rec.id, current=rec.status||"unknown";
        const summary=table==="bookings" ? [rec.service,rec.place,rec.preferred_date].filter(Boolean).join(" · ")
          : table==="amin_payment_requests" ? ["₹"+rec.amount,rec.note,rec.transaction_reference].filter(Boolean).join(" · ")
          : table==="payment_records" ? ["₹"+rec.amount,rec.currency,rec.transaction_reference].filter(Boolean).join(" · ")
          : [rec.subject,rec.priority].filter(Boolean).join(" · ");
        const statuses=OP_STATUS[table]||[];
        return '<article class="cc-card" style="margin:8px 0"><div class="cc-row"><div><strong style="font-size:14px">'+label(summary||id)+'</strong><small>'+label(id)+'</small></div><span class="cc-status">'+label(current)+'</span></div><div class="cc-actions"><select data-op-status="'+label(id)+'" style="padding:8px;border-radius:9px;background:#07172b;color:white;border:1px solid #38516b">'+statuses.map(s=>'<option value="'+s+'" '+(s===current?"selected":"")+'>'+s+'</option>').join("")+'</select><button class="cc-btn" type="button" data-op-save="'+label(id)+'">Update status</button></div></article>';
      }).join("");
      box.querySelectorAll(".cc-card").forEach((el,i)=>{el.style.cursor="pointer";el.title="Tap to view full record";el.addEventListener("click",ev=>{if(ev.target.closest("button,select"))return;showDetails(table+" · Full record",rows[i]);});});
      box.querySelectorAll("[data-op-save]").forEach(btn=>btn.addEventListener("click",async()=>{
        const id=btn.dataset.opSave, select=box.querySelector('[data-op-status="'+CSS.escape(id)+'"]'), next=select.value;
        if(!confirm("Update "+table+" status to "+next+"?"))return;
        btn.disabled=true;
        try {
          const action=table==="bookings"?"set_booking_status":table==="amin_payment_requests"?"set_payment_request_status":table==="payment_records"?"set_payment_record_status":"set_support_ticket_status";
          const payload=table==="bookings"?{booking_id:id,status:next}:table==="amin_payment_requests"?{request_id:id,status:next}:table==="payment_records"?{payment_id:id,status:next}:{ticket_id:id,status:next};
          await ownerAction({action,...payload});notify("Status updated in Supabase.");await loadOps();
        } catch(err){notify("Update failed: "+(err.message||"Unknown error"));btn.disabled=false;}
      }));
    } catch(e){status.textContent="Could not load operational records: "+(e.message||"Unknown error");}
  }
  async function saveSetting() {
    const key=$("ccSettingKey").value.trim(), raw=$("ccSettingValue").value.trim(), status=$("ccSettingStatus");
    if(!key||!raw){status.textContent="Enter both a setting key and JSON value.";return;}
    let value;try{value=JSON.parse(raw);}catch{status.textContent="Value must be valid JSON (strings need double quotes).";return;}
    const btn=$("ccSaveSetting");btn.disabled=true;status.textContent="Saving securely…";
    try{await ownerAction({action:"set_website_setting",setting_key:key,setting_value:value});status.textContent="Saved to Supabase. Check the relevant website module to confirm it consumes this key.";notify("Website setting saved.");}
    catch(e){status.textContent="Save failed: "+(e.message||"Unknown error");}
    finally{btn.disabled=false;}
  }
  function bindAccountControls() {
    $("ccLoadAccounts")?.addEventListener("click",loadAccounts);
    $("ccLoadOps")?.addEventListener("click",loadOps);
    $("ccOpsTable")?.addEventListener("change",loadOps);
    $("ccSaveSetting")?.addEventListener("click",saveSetting);
    $("ccLoadTable")?.addEventListener("click",()=>{tableOffset=0;loadTable();});
    $("ccTableSearch")?.addEventListener("input",renderTableRows);
    $("ccPrevPage")?.addEventListener("click",()=>{tableOffset=Math.max(0,tableOffset-50);loadTable();});
    $("ccNextPage")?.addEventListener("click",()=>{if(tableOffset+50<currentTableTotal){tableOffset+=50;loadTable();}});
    $("ccExportTable")?.addEventListener("click",exportTableCsv);
    $("ccExportAllTable")?.addEventListener("click",exportAllSelectedTable);
    $("ccPrintAllTable")?.addEventListener("click",printAllSelectedTable);
    $("ccExportAll")?.addEventListener("click",exportAllTables);
    $("ccAccountSearch")?.addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();loadAccounts();}});
    $("ccNoticeCancel")?.addEventListener("click",()=>{$("ccNoticeForm").style.display="none";});
    $("ccNoticeForm")?.addEventListener("submit",async e=>{
      e.preventDefault();const btn=$("ccNoticeForm").querySelector('button[type="submit"]');btn.disabled=true;
      try {await ownerAction({action:"send_notification",user_id:$("ccNoticeUserId").value,title:$("ccNoticeTitle").value.trim(),message:$("ccNoticeMessage").value.trim()});$("ccNoticeForm").reset();$("ccNoticeForm").style.display="none";notify("Notification sent.");}
      catch(err){notify("Notification failed: "+(err.message||"Unknown error"));}
      finally{btn.disabled=false;}
    });
  }
  function boot() {
    if (!document.documentElement.classList.contains("admin-ready")) { setTimeout(boot,300); return; }
    renderBase(); moduleRows(); bindAccountControls(); refresh();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded",boot,{once:true});
  else boot();
})();