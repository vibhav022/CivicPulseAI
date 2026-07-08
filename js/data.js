/* ============================================================================
   CivicPulse AI — design tokens, palettes & mock data
   Exposed on window.CP so app.js / nlp.js can share it.
============================================================================ */
window.CP = window.CP || {};

CP.C = {
  bg:"#F5F6FA", bgAlt:"#ECEFF6", panel:"#FFFFFF",
  navy:"#0B1F3B", navySoft:"#425068", navyFaint:"#8993A8",
  line:"#E3E7F0", lineStrong:"#CBD2E1",
  blue:"#1A73E8", blueDeep:"#0B4FBB", blueFaint:"#E8F0FE",
  green:"#188654", greenFaint:"#E5F5EC",
  amber:"#B7791F", amberFaint:"#FCF1DB",
  red:"#C5221F", redFaint:"#FCE8E6",
  white:"#FFFFFF",
};
CP.WA = { green:"#25D366", greenDeep:"#128C7E", greenFaint:"#E7F9EF" };

CP.URGENCY_STYLE = {
  Critical:{ fg:CP.C.red, bg:CP.C.redFaint },
  High:{ fg:CP.C.amber, bg:CP.C.amberFaint },
  Medium:{ fg:CP.C.blueDeep, bg:CP.C.blueFaint },
  Low:{ fg:CP.C.green, bg:CP.C.greenFaint },
};
CP.MAP_MARKER = {
  Critical:{ fg:"#C5221F", glow:"rgba(197,34,31,0.28)" },
  High:{ fg:"#E8710A", glow:"rgba(232,113,10,0.26)" },
  Medium:{ fg:"#F9AB00", glow:"rgba(249,171,0,0.26)" },
  Resolved:{ fg:"#188654", glow:"rgba(24,134,84,0.22)" },
};
CP.STATUS_STYLE = {
  Pending:{ fg:CP.C.amber, bg:CP.C.amberFaint },
  "In Progress":{ fg:CP.C.blueDeep, bg:CP.C.blueFaint },
  Resolved:{ fg:CP.C.green, bg:CP.C.greenFaint },
};
// Font Awesome icon per category
CP.CATEGORY_ICON = {
  "Water Supply":"fa-droplet",
  Sanitation:"fa-trash-can",
  Electrical:"fa-lightbulb",
  Drainage:"fa-water",
  Roads:"fa-road-barrier",
  Safety:"fa-triangle-exclamation",
  Education:"fa-graduation-cap",
};

CP.COMPLAINTS = [
  { id:"CP-2026-IND-0142", title:"No water supply for 5 days", ward:12, area:"Vijay Nagar", category:"Water Supply", priority:92, urgency:"Critical", status:"In Progress", dept:"Water Board", action:"Deploy emergency tanker fleet across ward 12", eta:"24-48 hours", time:"1 hr ago", citizenName:"Arjun Mehta", phone:"+91 98230 11142", stageIndex:3, adminNote:"Tanker dispatched, pipeline team inspecting source line.", assignedDept:"Water Supply Department" },
  { id:"CP-2291", title:"No water supply for 5 days", ward:12, area:"Rajendra Nagar", category:"Water Supply", priority:96, urgency:"Critical", status:"Pending", dept:"Water Board", action:"Deploy emergency tanker within 6 hrs", eta:"6 hrs", time:"18 min ago", citizenName:"Anita Sharma", phone:"+91 98261 40291", stageIndex:1, adminNote:"", assignedDept:"Water Supply Department" },
  { id:"CP-2288", title:"Drainage overflow after rain, road flooded", ward:7, area:"Shastri Colony", category:"Drainage", priority:91, urgency:"Critical", status:"Pending", dept:"Municipal Engineering", action:"Dispatch desilting crew, block road access", eta:"4 hrs", time:"42 min ago", citizenName:"Ravi Kumar", phone:"+91 97129 55831", stageIndex:2, adminNote:"", assignedDept:"Road Maintenance Department" },
  { id:"CP-2276", title:"Garbage not collected near govt. school", ward:12, area:"Rajendra Nagar", category:"Sanitation", priority:84, urgency:"High", status:"In Progress", dept:"Sanitation Dept.", action:"Add school zone to priority collection route", eta:"24 hrs", time:"2 hrs ago", citizenName:"Meena Joshi", phone:"+91 99938 27410", stageIndex:3, adminNote:"Route updated, pickup scheduled for tomorrow AM.", assignedDept:"Sanitation Department" },
  { id:"CP-2270", title:"Street light not working near park", ward:4, area:"Gandhi Path", category:"Electrical", priority:77, urgency:"High", status:"Pending", dept:"Electrical Maintenance", action:"Replace faulty ballast, inspect 3 nearby poles", eta:"48 hrs", time:"3 hrs ago", citizenName:"Suresh Patel", phone:"+91 90098 61723", stageIndex:2, adminNote:"", assignedDept:"Electricity Department" },
  { id:"CP-2265", title:"Overflowing manhole outside market", ward:9, area:"Ambedkar Market", category:"Drainage", priority:88, urgency:"Critical", status:"In Progress", dept:"Municipal Engineering", action:"Emergency sealing + tanker cleanup", eta:"8 hrs", time:"5 hrs ago", citizenName:"Kavita Verma", phone:"+91 96170 48325", stageIndex:3, adminNote:"Crew on-site, sealing in progress.", assignedDept:"Road Maintenance Department" },
  { id:"CP-2261", title:"Irregular water pressure in sector 5", ward:5, area:"Sector 5", category:"Water Supply", priority:62, urgency:"Medium", status:"Pending", dept:"Water Board", action:"Schedule pressure audit at pump station", eta:"72 hrs", time:"6 hrs ago", citizenName:"Manoj Yadav", phone:"+91 94251 30987", stageIndex:1, adminNote:"", assignedDept:"Water Supply Department" },
  { id:"CP-2255", title:"Pothole cluster causing two-wheeler accidents", ward:2, area:"Station Road", category:"Roads", priority:80, urgency:"High", status:"Pending", dept:"Roads & Infrastructure", action:"Cold-mix patching, add warning signage", eta:"48 hrs", time:"8 hrs ago", citizenName:"Priya Singh", phone:"+91 98932 77104", stageIndex:2, adminNote:"", assignedDept:"Road Maintenance Department" },
  { id:"CP-2249", title:"Garbage bin not cleared for a week", ward:12, area:"Rajendra Nagar", category:"Sanitation", priority:71, urgency:"High", status:"Pending", dept:"Sanitation Dept.", action:"Increase pickup frequency for ward 12", eta:"24 hrs", time:"10 hrs ago", citizenName:"Deepak Nair", phone:"+91 99771 62048", stageIndex:2, adminNote:"", assignedDept:"Sanitation Department" },
  { id:"CP-2240", title:"Broken footpath tiles near bus stop", ward:3, area:"Nehru Chowk", category:"Roads", priority:48, urgency:"Medium", status:"Resolved", dept:"Roads & Infrastructure", action:"Tile replacement completed", eta:"Done", time:"1 day ago", citizenName:"Rakesh Gupta", phone:"+91 92345 81029", stageIndex:4, adminNote:"Resolved and confirmed by citizen.", assignedDept:"Road Maintenance Department" },
  { id:"CP-2231", title:"Unsafe open electrical junction box", ward:6, area:"Model Town", category:"Safety", priority:89, urgency:"Critical", status:"In Progress", dept:"Electrical Maintenance", action:"Cordon area, replace junction box", eta:"10 hrs", time:"1 day ago", citizenName:"Sunita Rao", phone:"+91 97840 19256", stageIndex:3, adminNote:"Area cordoned, replacement part ordered.", assignedDept:"Electricity Department" },
  { id:"CP-2219", title:"Streetlights out near school crossing", ward:12, area:"Rajendra Nagar", category:"Electrical", priority:74, urgency:"High", status:"Pending", dept:"Electrical Maintenance", action:"Priority repair — child safety zone", eta:"24 hrs", time:"1 day ago", citizenName:"Vikram Chauhan", phone:"+91 90123 45670", stageIndex:1, adminNote:"", assignedDept:"Electricity Department" },
  { id:"CP-2202", title:"Water tanker request not fulfilled", ward:12, area:"Rajendra Nagar", category:"Water Supply", priority:58, urgency:"Medium", status:"Resolved", dept:"Water Board", action:"Tanker dispatched and delivered", eta:"Done", time:"2 days ago", citizenName:"Neha Malhotra", phone:"+91 98765 43210", stageIndex:4, adminNote:"Resolved, tanker delivered on schedule.", assignedDept:"Water Supply Department" },
];

CP.WARD_STATS = [
  { ward:12, count:34, top:"Water Supply" },
  { ward:7, count:21, top:"Drainage" },
  { ward:9, count:19, top:"Drainage" },
  { ward:4, count:17, top:"Electrical" },
  { ward:2, count:15, top:"Roads" },
  { ward:6, count:13, top:"Safety" },
  { ward:5, count:11, top:"Water Supply" },
  { ward:3, count:8, top:"Roads" },
];

CP.CATEGORY_DIST = [
  { name:"Water Supply", pct:28, color:CP.C.blue },
  { name:"Sanitation", pct:22, color:CP.C.green },
  { name:"Drainage", pct:19, color:CP.C.blueDeep },
  { name:"Electrical", pct:17, color:CP.C.amber },
  { name:"Roads", pct:9, color:CP.C.navySoft },
  { name:"Safety", pct:5, color:CP.C.red },
];

CP.RECOMMENDATIONS = [
  { text:"Ward 12 needs immediate water tanker support — 5th consecutive day of shortage reports.", tag:"Urgent", icon:"fa-droplet" },
  { text:"Garbage complaints increased 38% this week across sanitation zone B.", tag:"Trend", icon:"fa-arrow-trend-up" },
  { text:"Streetlight failures are clustered near school zones — safety escalation advised.", tag:"Safety", icon:"fa-triangle-exclamation" },
];

CP.TIMELINE = [
  { label:"Complaint received", desc:"Citizen submits voice or text report", icon:"fa-paper-plane" },
  { label:"AI classified", desc:"Category, sentiment & impact detected", icon:"fa-wand-magic-sparkles" },
  { label:"Priority assigned", desc:"Urgency score computed, ranked citywide", icon:"fa-gauge-high" },
  { label:"Department notified", desc:"Routed to the responsible authority", icon:"fa-building" },
  { label:"Action resolved", desc:"Field update logged, citizen notified", icon:"fa-circle-check" },
];

CP.SAMPLE_CHIPS = [
  "No water supply for 5 days",
  "Garbage not collected near school",
  "Street light not working",
  "Drainage overflow after rain",
];

CP.CATEGORY_LOGIC = {
  water:{ category:"Water Supply", dept:"Water Board", action:"Deploy tanker & inspect pipeline pressure", base:88 },
  garbage:{ category:"Sanitation", dept:"Sanitation Dept.", action:"Escalate to zonal collection route", base:74 },
  street:{ category:"Electrical", dept:"Electrical Maintenance", action:"Dispatch repair crew, inspect nearby poles", base:70 },
  light:{ category:"Electrical", dept:"Electrical Maintenance", action:"Dispatch repair crew, inspect nearby poles", base:70 },
  drain:{ category:"Drainage", dept:"Municipal Engineering", action:"Deploy desilting crew, monitor water level", base:90 },
  overflow:{ category:"Drainage", dept:"Municipal Engineering", action:"Deploy desilting crew, monitor water level", base:90 },
  road:{ category:"Roads", dept:"Roads & Infrastructure", action:"Schedule patching crew, add signage", base:65 },
  pothole:{ category:"Roads", dept:"Roads & Infrastructure", action:"Schedule patching crew, add signage", base:65 },
  electric:{ category:"Safety", dept:"Electrical Maintenance", action:"Cordon area, replace faulty equipment", base:92 },
};

CP.MAP_HOTSPOTS = [
  { id:"vijaynagar", area:"Vijay Nagar", ward:12, category:"Water Supply", count:12, priority:96, urgency:"Critical", dept:"Water Board", action:"Deploy emergency tanker fleet across ward 12", lat:22.7533, lng:75.8937, x:26, y:30 },
  { id:"palasia", area:"Palasia", ward:8, category:"Sanitation", count:8, priority:78, urgency:"High", dept:"Sanitation Dept.", action:"Increase pickup frequency, audit collection routes", lat:22.7244, lng:75.8839, x:66, y:20 },
  { id:"rajwada", area:"Rajwada", ward:3, category:"Electrical", count:5, priority:58, urgency:"Medium", dept:"Electrical Maintenance", action:"Inspect and replace faulty streetlight ballasts", lat:22.7179, lng:75.8546, x:46, y:52 },
  { id:"bengalisquare", area:"Bengali Square", ward:15, category:"Drainage", count:10, priority:92, urgency:"Critical", dept:"Municipal Engineering", action:"Deploy desilting crew, monitor overflow levels", lat:22.6893, lng:75.8674, x:78, y:58 },
  { id:"bhawarkua", area:"Bhawarkua", ward:21, category:"Roads", count:7, priority:70, urgency:"High", dept:"Roads & Infrastructure", action:"Cold-mix patching, add hazard signage", lat:22.6797, lng:75.8698, x:34, y:76 },
  { id:"scheme78", area:"Scheme 78", ward:18, category:"Sanitation", count:4, priority:32, urgency:"Resolved", dept:"Sanitation Dept.", action:"Issue resolved — routine monitoring only", lat:22.7522, lng:75.8347, x:16, y:58 },
];

CP.MAP_FILTERS = ["All Issues","Critical","High","Water","Garbage","Drainage","Resolved"];

CP.TRACKER_STAGES = [
  { key:"received", label:"Complaint Received", desc:"Citizen issue has been submitted successfully.", time:"Today, 09:20 AM" },
  { key:"classified", label:"AI Classified", desc:"AI categorized the complaint and assigned urgency.", time:"Today, 09:21 AM" },
  { key:"assigned", label:"Department Assigned", desc:"Complaint sent to the responsible department.", time:"Today, 09:28 AM" },
  { key:"started", label:"Work Started", desc:"Field team has started action on site.", time:"Today, 11:10 AM" },
  { key:"resolved", label:"Resolved", desc:"Issue fixed and awaiting citizen confirmation.", time:"Pending" },
];
CP.NEXT_STEPS = [
  { text:"Field team inspection", icon:"fa-users" },
  { text:"Temporary water tanker support", icon:"fa-droplet" },
  { text:"Pipeline issue verification", icon:"fa-wrench" },
  { text:"Citizen confirmation after resolution", icon:"fa-circle-check" },
];
CP.ADMIN_STATUS_OPTIONS = ["Received","AI Classified","Department Assigned","Work Started","Resolved"];
CP.DEPARTMENTS = [
  "Water Supply Department","Sanitation Department","Electricity Department",
  "Road Maintenance Department","Health Department",
];
CP.SIMULATED_INCOMING = [
  { title:"Sewage leakage near residential block", area:"Scheme 54", ward:16, category:"Drainage", urgency:"Critical", priority:94, citizenName:"Farah Sheikh", phone:"+91 90000 11223", assignedDept:"Road Maintenance Department" },
  { title:"Contaminated water reported in supply line", area:"Bhawarkua", ward:21, category:"Water Supply", urgency:"Critical", priority:90, citizenName:"Imran Qureshi", phone:"+91 90000 44556", assignedDept:"Water Supply Department" },
  { title:"Stray dog bite reported near park", area:"Palasia", ward:8, category:"Safety", urgency:"High", priority:82, citizenName:"Geeta Iyer", phone:"+91 90000 77889", assignedDept:"Health Department" },
];
CP.ADMIN_PHONE = "+91 7803851101";

CP.LOG_TYPES = {
  submitted:{ label:"Complaint submitted", icon:"fa-paper-plane", color:CP.C.blue },
  whatsapp_admin_prepared:{ label:"WhatsApp alert prepared for admin", icon:"fa-bell", color:CP.C.amber },
  status_updated:{ label:"Admin updated status", icon:"fa-sliders", color:CP.C.blueDeep },
  citizen_update_prepared:{ label:"Citizen update prepared", icon:"fa-comment", color:CP.C.blue },
  message_sent:{ label:"Message sent", icon:"fa-circle-check", color:CP.WA.greenDeep },
  voice_captured:{ label:"Voice input captured & language detected", icon:"fa-microphone", color:CP.WA.greenDeep },
  translated:{ label:"Auto-translated to English", icon:"fa-language", color:CP.C.blueDeep },
  autofilled:{ label:"Form auto-filled by AI", icon:"fa-wand-magic-sparkles", color:CP.C.blue },
  photo_attached:{ label:"Photo attached to complaint", icon:"fa-camera", color:CP.C.navySoft },
};

CP.INDIAN_STATES = [
  "Andhra Pradesh","Arunachal Pradesh","Assam","Bihar","Chhattisgarh","Goa","Gujarat","Haryana",
  "Himachal Pradesh","Jharkhand","Karnataka","Kerala","Madhya Pradesh","Maharashtra","Manipur",
  "Meghalaya","Mizoram","Nagaland","Odisha","Punjab","Rajasthan","Sikkim","Tamil Nadu","Telangana",
  "Tripura","Uttar Pradesh","Uttarakhand","West Bengal",
];
CP.CATEGORIES = ["Water Supply","Sanitation","Electrical","Drainage","Roads","Education"];

/* ---------------------------------------------------------------------------
   AUTH / DEMO ACCOUNTS
   Prototype-only, client-side auth. In production this would be a real
   server-side auth system. Passwords stored here for demo purposes only.
--------------------------------------------------------------------------- */
CP.AUTH_USERS = [
  { username:"admin",   password:"admin123",   role:"admin",   name:"Municipal Admin" },
  { username:"citizen", password:"citizen123", role:"citizen", name:"Anita Sharma" },
];