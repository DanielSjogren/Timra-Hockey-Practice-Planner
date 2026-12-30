// Simple UI translation: English is the source language, Swedish via exact-string lookup.
// translateDom() translates text nodes and title/aria-label/placeholder attributes in a subtree
// and remembers the English originals so the language can be switched back and forth.
export const SV = {
  // header / static
  'New': 'Ny', 'Open': 'Öppna', 'Save': 'Spara', 'Save as': 'Spara som', 'Export PNG': 'Exportera PNG',
  'New (Ctrl+N)': 'Ny (Ctrl+N)', 'Open (Ctrl+O)': 'Öppna (Ctrl+O)', 'Save (Ctrl+S)': 'Spara (Ctrl+S)',
  'Save as (Ctrl+Shift+S)': 'Spara som (Ctrl+Shift+S)', 'Export PNG (Ctrl+E)': 'Exportera PNG (Ctrl+E)',
  'Undo (Ctrl+Z)': 'Ångra (Ctrl+Z)', 'Redo (Ctrl+Y)': 'Gör om (Ctrl+Y)', 'Undo': 'Ångra', 'Redo': 'Gör om',
  'Full': 'Hel', 'Half L': 'Halv V', 'Half R': 'Halv H', 'Zone L': 'Zon V', 'Zone R': 'Zon H', 'Middle': 'Mitt',
  'Rink view': 'Rinkvy', 'Language': 'Språk',
  'Drill title': 'Övningens namn', 'Drill description, key points, coaching cues...': 'Beskrivning, nyckelpunkter, coachning...',
  'V select · Esc cancel · Del delete · Ctrl+D duplicate · Shift snaps angles': 'V markera · Esc avbryt · Del ta bort · Ctrl+D duplicera · Shift låser vinklar',
  'Grid': 'Rutnät', 'Show grid (G)': 'Visa rutnät (G)', 'About': 'Om', 'Close': 'Stäng', 'Version': 'Version',
  'Handles': 'Handtag', 'Show resize/rotate handles (H)': 'Visa handtag för storlek/rotation (H)',
  'grid on/off': 'rutnät av/på', 'All rights reserved.': 'Alla rättigheter förbehållna.', 'Created by': 'Skapad av',
  "A custom branded ice drill maker for Timrå IK – draw, save and share hockey drills on a rink in the club's own colors.":
    'En egen, klubbanpassad övningsritare för Timrå IK – rita, spara och dela hockeyövningar på en rink i klubbens egna färger.',
  'Bold (Ctrl+B)': 'Fet (Ctrl+B)', 'Italic (Ctrl+I)': 'Kursiv (Ctrl+I)', 'Underline (Ctrl+U)': 'Understruken (Ctrl+U)',
  'Bullet list': 'Punktlista', 'Numbered list': 'Numrerad lista', 'Clear formatting': 'Rensa formatering',
  'Text formatting': 'Textformatering', 'Drill description': 'Beskrivning',
  'Cancel': 'Avbryt', 'OK': 'OK', 'Untitled drill': 'Namnlös övning', 'Tools': 'Verktyg', 'Properties': 'Egenskaper',
  // tool groups / options
  'Select': 'Markera', 'Skating': 'Skridskoåkning', 'Puck movement & lines': 'Puckförflyttning & linjer',
  'Players': 'Spelare', 'Equipment': 'Utrustning', 'Text, numbers & areas': 'Text, siffror & ytor',
  'Draw': 'Rita', 'Free hand': 'Frihand', 'Straight': 'Rak', 'End': 'Slut', 'Arrow': 'Pil', 'Stop': 'Stopp', 'None': 'Ingen',
  'Select / move (V)': 'Markera / flytta (V)', 'Select / move': 'Markera / flytta',
  // line kinds
  'Skate': 'Åkning', 'Skate with puck': 'Åkning med puck', 'Skate backwards (C cuts)': 'Baklänges (C-skär)',
  'Backwards with puck': 'Baklänges med puck', 'Lateral skating': 'Sidledsåkning', 'Pass': 'Passning', 'Shot': 'Skott',
  'Line': 'Linje', 'Dashed line': 'Streckad linje', ' (free hand)': ' (frihand)', ' (straight)': ' (rak)',
  // objects
  'Forward (F1, F2…)': 'Forward (F1, F2…)', 'Defense (D1, D2…)': 'Back (D1, D2…)', 'Opponent (X1, X2…)': 'Motståndare (X1, X2…)',
  'Player – click again for blank, X, C, LW, RW, LD, RD, G, Co': 'Spelare – klicka igen för tom, X, F, D, C, LW, RW, LD, RD, G, Co',
  'Puck': 'Puck', 'Group of pucks': 'Puckhög', 'Tire': 'Däck', 'Cone': 'Kon', 'Net (side)': 'Mål (från sidan)',
  'Net (end)': 'Mål (framifrån)', 'Stick': 'Klubba', 'Stickhandling tool': 'Puckteknikredskap', 'Wooden bench': 'Träbänk',
  'Foam divider – click again for single (drag) or 10 × 3 m rows': 'Skumsarg – klicka igen för enkel (dra) eller rader 10 × 3 m',
  'Number – click again for 0–9': 'Siffra – klicka igen för 0–9', 'Step number (auto)': 'Stegnummer (auto)', 'Text': 'Text',
  'Rectangle': 'Rektangel', 'Ellipse': 'Ellips', 'Triangle': 'Triangel',
  'Player: ': 'Spelare: ', 'blank': 'tom', 'Blank': 'Tom', 'Number: ': 'Siffra: ', 'Opponent X1, X2…': 'Motståndare X1, X2…',
  'Foam divider – drag to draw (click = 3 m)': 'Skumsarg – dra för att rita (klick = 3 m)',
  'Foam row 10 × 3 m, side to side – click to place': 'Skumsargrad 10 × 3 m, sarg till sarg – klicka för att placera',
  'Foam row 10 × 3 m, horizontal – click to place': 'Skumsargrad 10 × 3 m, vågrät – klicka för att placera',
  'Single divider (3 m, drag to draw)': 'Enkel sarg (3 m, dra för att rita)', '10 × 3 m side to side': '10 × 3 m sarg till sarg',
  '10 × 3 m horizontal': '10 × 3 m vågrät',
  // type names
  'Bench': 'Bänk', 'Player': 'Spelare', 'Pucks': 'Puckar', 'Net': 'Mål', 'Border': 'Skumsarg', 'Number': 'Siffra',
  'Step': 'Steg', 'Area': 'Yta', 'Item': 'Objekt', 'selected': 'markerad',
  // panel
  'New items': 'Nya objekt', 'Color for lines, text and areas': 'Färg för linjer, text och ytor', 'Line width': 'Linjebredd',
  'Center ice logo': 'Logga vid mittcirkeln', 'Logo opacity': 'Loggans synlighet', 'Choose image…': 'Välj bild…', 'Use Timrå IK': 'Använd Timrå IK',
  'Timrå IK (built in)': 'Timrå IK (inbyggd)', 'Custom': 'Egen', 'No logo': 'Ingen logga', 'Logo hidden': 'Loggan dold',
  'Stickhandling trainer': 'Klubbteknikbana', 'Pro screen (shot blocker)': 'Pro screen (skottskydd)', 'Pro screen': 'Pro screen',
  'Pick a tool on the left and draw on the rink. Click an item to select it, then drag to move, use the corner handles to scale and the round handle to rotate.':
    'Välj ett verktyg till vänster och rita på isen. Klicka på ett objekt för att markera det, dra för att flytta, använd hörnen för att skala och det runda handtaget för att rotera.',
  'Tools with a small corner mark (player, number) have variants – click the tool again to choose.':
    'Verktyg med ett litet hörnmärke (spelare, siffra, skumsarg) har varianter – klicka på verktyget igen för att välja.',
  'select ·': 'markera ·', 'cancel': 'avbryt', 'delete ·': 'ta bort ·', 'duplicate': 'duplicera', 'copy/paste': 'kopiera/klistra in',
  'Arrows': 'Pilar', 'nudge (': 'knuffa (', '= 1 m)': '= 1 m)', 'rotate 15° ·': 'rotera 15° ·', 'snaps angles': 'låser vinklar',
  'Line type': 'Linjetyp', 'Type': 'Typ', 'Label': 'Etikett', 'Color': 'Färg', 'Pieces': 'Delar', 'Length': 'Längd',
  'Length per piece': 'Längd per del', 'Second color (every other piece)': 'Andra färg (varannan del)', 'Thickness': 'Tjocklek',
  'Fill': 'Fyllning', 'Solid': 'Hel', 'Hatched': 'Streckad', 'Fill opacity': 'Fyllnadens synlighet', 'Outline': 'Kontur', 'Dashed': 'Streckad',
  'Rotation': 'Rotation', 'Scale': 'Skala', 'Duplicate': 'Duplicera', 'Reset rotate/scale': 'Återställ rotation/skala',
  'Bring to front': 'Lägg överst', 'Send to back': 'Lägg underst', 'Flip': 'Spegla', 'Delete': 'Ta bort',
  // messages
  'Drill saved': 'Övningen sparad', 'Save failed: ': 'Kunde inte spara: ', 'Open drill': 'Öppna övning',
  'You have unsaved changes. Discard them and open another drill?': 'Du har osparade ändringar. Vill du kasta dem och öppna en annan övning?',
  'Drill opened': 'Övningen öppnad', 'Could not open: ': 'Kunde inte öppna: ', 'New drill': 'Ny övning',
  'You have unsaved changes. Discard them and start a new drill?': 'Du har osparade ändringar. Vill du kasta dem och börja på en ny övning?',
  'PNG exported': 'PNG exporterad', 'Export failed: ': 'Exporten misslyckades: ', 'Timrå IK logo restored': 'Timrå IK-loggan återställd',
  'Center ice logo updated': 'Loggan uppdaterad', 'Could not load logo: ': 'Kunde inte läsa loggan: ',
  'Logo too large to remember – shown for this session': 'Loggan är för stor för att sparas – visas bara nu',
  'Restored your last session': 'Din senaste session har återställts',
};

let lang = 'en';
export const getLang = () => lang;
export const setLang = l => { lang = l === 'sv' ? 'sv' : 'en'; document.documentElement.lang = lang; };
export const tr = s => (lang === 'sv' && SV[s] !== undefined ? SV[s] : s);

const origText = new WeakMap();
const ATTRS = ['title', 'aria-label', 'placeholder', 'data-placeholder'];

export function translateDom(root) {
  if (!root) return;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: n => (n.parentElement && n.parentElement.closest('svg, script, style, textarea, [contenteditable]') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
  });
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  for (const n of nodes) {
    if (!origText.has(n)) origText.set(n, n.nodeValue);
    const orig = origText.get(n);
    const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(orig);
    if (!m[2]) continue;
    n.nodeValue = m[1] + tr(m[2]) + m[3];
  }
  const els = [root, ...root.querySelectorAll('[title], [aria-label], [placeholder], [data-placeholder]')];
  for (const el of els) {
    if (!el.getAttribute) continue;
    el.__orig = el.__orig || {};
    for (const a of ATTRS) {
      if (!el.hasAttribute(a)) continue;
      if (!(a in el.__orig)) el.__orig[a] = el.getAttribute(a);
      el.setAttribute(a, tr(el.__orig[a]));
    }
  }
}
