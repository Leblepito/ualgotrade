/* Lucide icon wrapper — matches lucide-react API surface the repo uses.
   Any icon imported like `import { ArrowRight } from 'lucide-react'` in TSX
   maps here to <Icon name="ArrowRight" size={16} /> or <ArrowRight size={16} />.
*/
const { createElement: h } = React;

function Icon({ name, size = 16, strokeWidth = 1.75, className = "", style, ...rest }) {
  const ref = React.useRef(null);
  React.useEffect(() => {
    if (!ref.current || !window.lucide) return;
    // Reset previous icon if any
    ref.current.innerHTML = "";
    const iconName = name
      .replace(/([A-Z])/g, "-$1")
      .toLowerCase()
      .replace(/^-/, "");
    const icons = window.lucide.icons || {};
    const key = Object.keys(icons).find(
      (k) => k.toLowerCase() === iconName || k.toLowerCase().replace(/-/g, "") === iconName.replace(/-/g, "")
    );
    const def = key ? icons[key] : null;
    if (!def) {
      // fallback: simple circle
      ref.current.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/></svg>`;
      return;
    }
    const svg = window.lucide.createElement(def);
    svg.setAttribute("width", size);
    svg.setAttribute("height", size);
    svg.setAttribute("stroke-width", strokeWidth);
    ref.current.appendChild(svg);
  }, [name, size, strokeWidth]);
  return h("span", {
    ref,
    className,
    style: { display: "inline-flex", alignItems: "center", justifyContent: "center", width: size, height: size, flexShrink: 0, ...style },
    "aria-hidden": true,
    ...rest,
  });
}

// Ergonomic aliases matching lucide-react named imports
const mkIcon = (name) => (props) => h(Icon, { name, ...props });

const icons = {};
[
  "ArrowRight","ArrowLeft","ArrowUp","ArrowDown","ArrowUpRight","ArrowDownRight",
  "Play","Pause","Square","Power","PowerOff",
  "Shield","ShieldCheck","Zap","Lock","Unlock",
  "TrendingUp","TrendingDown","Activity","BarChart3","LineChart","CandlestickChart",
  "Bot","Cpu","Sparkles","Target","Crosshair",
  "Bell","Settings","Settings2","User","Users","LogOut",
  "Search","Filter","MoreHorizontal","MoreVertical","ChevronDown","ChevronUp","ChevronRight","ChevronLeft",
  "Check","CheckCircle2","X","XCircle","AlertTriangle","AlertCircle","Info","CircleHelp",
  "Home","Grid2x2","Grid3x3","Layers","LayoutDashboard","LayoutGrid","List",
  "DollarSign","CircleDollarSign","Wallet","Banknote","Coins","Percent","BadgePercent",
  "RefreshCw","Loader2","Clock","Calendar","CalendarDays","History",
  "Plus","Minus","PlusCircle","MinusCircle","Trash2","Copy","Edit3","ExternalLink",
  "Eye","EyeOff","Star","Heart","Bookmark","Flag","Pin","PinOff",
  "Gauge","Flame","Rocket","Swords","Shuffle","Radar","Radio","Wifi","Signal",
  "Download","Upload","Share2","Link2","MessageSquare","MessageCircle","Send",
  "Menu","PanelLeft","PanelRight","Maximize2","Minimize2",
  "ChartCandlestick","GitBranch","Workflow","Network","Fingerprint","KeySquare",
  "ArrowRightLeft","ArrowLeftRight","CircleArrowUp","CircleArrowDown",
  "Circle","Dot","Waves","Siren","HandCoins","Brain","BrainCircuit","Volume2",
  "Cable","Globe","Server","Database","ShieldAlert","Hexagon","Triangle",
  "BookOpen","Book","FileText","Terminal","Code2",
  "Compass","Droplets","HelpCircle","PlayCircle",
].forEach((n) => (icons[n] = mkIcon(n)));

Object.assign(window, { Icon, icons });
