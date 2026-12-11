import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  ArrowRight,
  ArrowUpRight,
  Backpack,
  BookOpen,
  Building2,
  CheckCircle2,
  ChevronRight,
  Coffee,
  Compass,
  CreditCard,
  FlaskConical,
  Handshake,
  Headphones,
  KeyRound,
  Laptop,
  MapPin,
  MessageCircle,
  Search,
  Shield,
  ShieldCheck,
  Sparkles,
  Wallet
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../app/AuthContext';
import { CampusIllustration } from '../components/CampusIllustration';
import { PublicLayout } from '../layouts/PublicLayout';

interface ShowcaseStep {
  id: string;
  title: string;
  cta: string;
  to: string;
  tag: string;
  desktopTitle: string;
  desktopBadge: string;
  desktopMetric: string;
  desktopSub: string;
  desktopRows: Array<{ label: string; meta: string; status: string }>;
  mobileTitle: string;
  mobileBadge: string;
  mobileHighlight: string;
  mobileAction: string;
}

const SHOWCASE_STEPS: ShowcaseStep[] = [
  {
    id: 'workspace',
    title: 'Track reports, matches, and claims in one workspace',
    cta: 'Explore Dashboard',
    to: '/dashboard',
    tag: '01 / WORKSPACE',
    desktopTitle: 'RECLAIM Unified Campus Workspace',
    desktopBadge: 'LIVE SYNC',
    desktopMetric: '12 Active · 4 Matched',
    desktopSub: 'Lost & found reports cross-evaluated automatically on arrival',
    desktopRows: [
      { label: 'Sony WH-1000XM5 Headphones', meta: 'Main Library · Lost & Found pair', status: '94.6% Match' },
      { label: 'Bellroy Leather Bifold Wallet', meta: 'Student Center · 1 prompt active', status: 'Verified' },
      { label: 'Casio fx-991EX Calculator', meta: 'Engineering E-204 · Photo attached', status: 'Active' },
      { label: 'Dorm Brass Keychain', meta: 'Science Lobby · Custody Desk', status: 'Pending' }
    ],
    mobileTitle: 'Your Workspace',
    mobileBadge: '3 NEW UPDATES',
    mobileHighlight: 'Strong match detected near Main Library',
    mobileAction: 'Inspect match breakdown'
  },
  {
    id: 'matches',
    title: 'Inspect deterministic match breakdowns & scores',
    cta: 'View Matches',
    to: '/matches',
    tag: '02 / EXPLAINABLE MATCHING',
    desktopTitle: 'Multi-Attribute Similarity Breakdown',
    desktopBadge: 'DETERMINISTIC',
    desktopMetric: '94.6 / 100',
    desktopSub: '100% evidence coverage · Transparent weights across 6 dimensions',
    desktopRows: [
      { label: 'Category Alignment (20%)', meta: 'Electronics ↔ Electronics', status: '+20.0 pts' },
      { label: 'Title & Description Similarity (25%)', meta: 'Normalized Jaccard & tokens', status: '+22.5 pts' },
      { label: 'Campus Zone Proximity (20%)', meta: 'Main Library Level 2', status: '+20.0 pts' },
      { label: 'Brand, Colour & Timeline (35%)', meta: 'Sony WH-1000XM5 · Matte Black', status: '+32.1 pts' }
    ],
    mobileTitle: 'Match #RC-0472',
    mobileBadge: 'STRONG MATCH',
    mobileHighlight: '94.6% weighted score · Zero hidden AI guessing',
    mobileAction: 'Open claim form'
  },
  {
    id: 'verification',
    title: 'Verify ownership with smart semantic Q&A',
    cta: 'See Verification',
    to: '/explore',
    tag: '03 / SMART VERIFICATION',
    desktopTitle: 'Server-Side Confidential Challenge Check',
    desktopBadge: 'AES-256-GCM',
    desktopMetric: '1 / 1 Matched',
    desktopSub: 'Expected answers sealed at rest · Semantic & typo-tolerant evaluation',
    desktopRows: [
      { label: 'Finder Clue (Sealed)', meta: 'Sticker inside mesh pocket?', status: 'HMAC + GCM' },
      { label: 'Claimant Response', meta: '“silver spacecraft sticker inside”', status: 'Semantic ✓' },
      { label: 'Numeric PIN Strict Guard', meta: 'Zero fuzzy tolerance on digits', status: 'Enforced' },
      { label: 'Auto-Approval Gate', meta: 'All confidential prompts cleared', status: 'Approved' }
    ],
    mobileTitle: 'Ownership Check',
    mobileBadge: 'AUTO-APPROVED',
    mobileHighlight: 'All confidential answers verified on server',
    mobileAction: 'View approval status'
  },
  {
    id: 'handover',
    title: 'Coordinate handovers via WhatsApp & single-use codes',
    cta: 'Open Recovery',
    to: '/recovery',
    tag: '04 / HANDOVER & DISPATCH',
    desktopTitle: 'Authorized Recovery & Meetup Dispatch',
    desktopBadge: 'RESERVED',
    desktopMetric: 'Code Ready · 72h',
    desktopSub: 'Phone numbers unlocked only for verified finder & owner after approval',
    desktopRows: [
      { label: 'Email + WhatsApp Dispatch', meta: 'Tailored finder & owner alerts', status: 'Delivered' },
      { label: 'Counterpart Direct Link', meta: 'wa.me meetup chat unlocked', status: 'Authorized' },
      { label: 'Single-Use Handover Code', meta: 'Expiring physical confirmation', status: 'K9P4-M7R2' },
      { label: 'Audit Trail Entry', meta: 'Completed handover timestamped', status: 'Recorded' }
    ],
    mobileTitle: 'Coordinate Meetup',
    mobileBadge: 'HANDOVER READY',
    mobileHighlight: 'Code: K9P4-M7R2 · Main Library Security Desk',
    mobileAction: 'Message on WhatsApp'
  }
];

type ReportFilterTab = 'All' | 'Found' | 'Lost' | 'Verified';

interface RecentFeedItem {
  id: string;
  title: string;
  zone: string;
  status: Exclude<ReportFilterTab, 'All'>;
  timeAgo: string;
  clueLabel: string;
  category: string;
}

const RECENT_FEED_ITEMS: RecentFeedItem[] = [
  {
    id: 'sony-xm5',
    title: 'Sony WH-1000XM5 Headphones',
    zone: 'Main Library · Level 2',
    status: 'Found',
    timeAgo: '14m ago',
    clueLabel: 'Mesh pocket sticker challenge active',
    category: 'Electronics'
  },
  {
    id: 'brass-keys',
    title: 'Brass Dorm Keychain (3 Keys)',
    zone: 'Engineering Block · Lobby',
    status: 'Lost',
    timeAgo: '42m ago',
    clueLabel: 'Tag engraving match pending',
    category: 'Keys'
  },
  {
    id: 'bellroy-wallet',
    title: 'Bellroy Brown Leather Wallet',
    zone: 'Student Center · Desk B',
    status: 'Verified',
    timeAgo: '1h ago',
    clueLabel: 'Ownership verified · Handover ready',
    category: 'Wallets'
  },
  {
    id: 'casio-calc',
    title: 'Casio fx-991EX Calculator',
    zone: 'Science Building · Room 204',
    status: 'Found',
    timeAgo: '2h ago',
    clueLabel: 'Back cover sticker check sealed',
    category: 'Electronics'
  }
];

type RecoveryStageId = 'Lost' | 'Matched' | 'Verified' | 'Returned';

const RECOVERY_STAGES: Array<{
  id: RecoveryStageId;
  headline: string;
  stat: string;
  delta: string;
  sublabel: string;
  badge: string;
  path: string;
  endX: number;
  endY: number;
}> = [
  {
    id: 'Lost',
    headline: 'Report Intake Logged',
    stat: '6 Attributes',
    delta: '+6 indexed fields',
    sublabel: 'Category, colour, brand & campus zone indexed',
    badge: 'STEP 01',
    path: 'M0 86 L36 82 L72 78 L108 75 L144 70 L180 68 L216 62 L240 58',
    endX: 240,
    endY: 58
  },
  {
    id: 'Matched',
    headline: 'Deterministic Match Ranked',
    stat: '94.6% Score',
    delta: '+22.5% text similarity',
    sublabel: 'Weighted multi-attribute breakdown ready',
    badge: 'STEP 02',
    path: 'M0 88 L34 78 L68 72 L104 54 L138 58 L174 36 L208 40 L240 26',
    endX: 240,
    endY: 26
  },
  {
    id: 'Verified',
    headline: 'Confidential Proof Cleared',
    stat: 'HMAC + GCM',
    delta: '1 / 1 prompt verified',
    sublabel: 'All secret challenge prompts matched on server',
    badge: 'STEP 03',
    path: 'M0 88 L34 80 L68 62 L104 46 L138 40 L174 24 L208 18 L240 12',
    endX: 240,
    endY: 12
  },
  {
    id: 'Returned',
    headline: 'Handover Code Confirmed',
    stat: '100% Recovered',
    delta: '+1 audit log sealed',
    sublabel: 'Single-use code verified & audit trail sealed',
    badge: 'COMPLETE',
    path: 'M0 90 L34 76 L68 58 L104 40 L138 30 L174 16 L208 10 L240 4',
    endX: 240,
    endY: 4
  }
];

interface TrailTileDef {
  label: string;
  icon: typeof BookOpen;
  tileClass: string;
}

const TRAIL_TILES: TrailTileDef[] = [
  { label: 'Library', icon: BookOpen, tileClass: 'bg-[#E3F7F0] text-[#026D51]' },
  { label: 'Keys', icon: KeyRound, tileClass: 'bg-[#EEF2FF] text-[#3730A3]' },
  { label: 'Audio', icon: Headphones, tileClass: 'bg-[#12131A] text-[#00D09C]' },
  { label: 'Laptop', icon: Laptop, tileClass: 'bg-[#00D09C] text-[#12131A]' },
  { label: 'Wallet', icon: Wallet, tileClass: 'bg-[#FEF3C7] text-[#92400E]' },
  { label: 'ID Card', icon: CreditCard, tileClass: 'bg-[#5D6BFF] text-[#FFFFFF]' },
  { label: 'Bags', icon: Backpack, tileClass: 'bg-[#ECFDF5] text-[#065F46]' },
  { label: 'Security', icon: ShieldCheck, tileClass: 'bg-[#1F222D] text-[#FFFFFF]' },
  { label: 'Lab', icon: FlaskConical, tileClass: 'bg-[#F3E8FF] text-[#6B21A8]' },
  { label: 'Hostel', icon: Building2, tileClass: 'bg-[#D1F4EA] text-[#01523D]' },
  { label: 'Cafeteria', icon: Coffee, tileClass: 'bg-[#FFE4E6] text-[#9F1239]' },
  { label: 'Verified', icon: CheckCircle2, tileClass: 'bg-[#00D09C] text-[#04241B]' },
  { label: 'Handover', icon: Handshake, tileClass: 'bg-[#E0E7FF] text-[#312E81]' },
  { label: 'Match', icon: Sparkles, tileClass: 'bg-[#A3C962] text-[#141F05]' },
  { label: 'Campus', icon: Compass, tileClass: 'bg-[#F1F5F9] text-[#12131A]' }
];

function InteractiveTrailGrid() {
  const gridRef = useRef<HTMLDivElement>(null);
  const cellRefs = useRef<Array<HTMLDivElement | null>>([]);
  const fadeTimersRef = useRef<Map<number, number>>(new Map());
  const [gridDims, setGridDims] = useState({ cols: 18, rows: 12 });

  useEffect(() => {
    const gridEl = gridRef.current;
    if (!gridEl || typeof window === 'undefined') return;

    const updateDims = () => {
      const rect = gridEl.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const cellSize = window.innerWidth < 640 ? 64 : 76;
      const cols = Math.max(8, Math.ceil(rect.width / cellSize) + 1);
      const rows = Math.max(8, Math.ceil(rect.height / cellSize) + 1);
      setGridDims((prev) => (prev.cols === cols && prev.rows === rows ? prev : { cols, rows }));
    };

    updateDims();

    let observer: ResizeObserver | undefined;
    if (typeof ResizeObserver === 'function') {
      observer = new ResizeObserver(updateDims);
      observer.observe(gridEl);
    } else {
      window.addEventListener('resize', updateDims);
    }

    const timersMap = fadeTimersRef.current;
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', updateDims);
      timersMap.forEach((id) => window.clearTimeout(id));
      timersMap.clear();
    };
  }, []);

  // Touch / mobile ambient pulse on peripheral cells (disabled when reduced motion is preferred)
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const isTouchViewport =
      window.matchMedia('(hover: none), (pointer: coarse)').matches || window.innerWidth < 768;
    if (!isTouchViewport) return;

    const total = gridDims.cols * gridDims.rows;
    const pulseIds: number[] = [];

    const triggerAmbientPulse = () => {
      const count = 1 + (Math.floor(Math.random() * 2) % 2);
      for (let k = 0; k < count; k++) {
        const row = Math.floor(Math.random() * Math.max(1, gridDims.rows - 2)) + 1;
        const leftSide = Math.random() < 0.5;
        const col = leftSide
          ? Math.floor(Math.random() * Math.max(1, Math.floor(gridDims.cols * 0.25)))
          : gridDims.cols - 1 - Math.floor(Math.random() * Math.max(1, Math.floor(gridDims.cols * 0.25)));
        const idx = row * gridDims.cols + Math.max(0, Math.min(gridDims.cols - 1, col));
        if (idx >= total) continue;

        const el = cellRefs.current[idx];
        if (!el) continue;

        el.classList.add('is-active');
        const tId = window.setTimeout(() => {
          el.classList.remove('is-active');
        }, 900);
        pulseIds.push(tId);
      }
    };

    const intervalId = window.setInterval(triggerAmbientPulse, 2200);
    return () => {
      window.clearInterval(intervalId);
      pulseIds.forEach((id) => window.clearTimeout(id));
    };
  }, [gridDims.cols, gridDims.rows]);

  const handleCellEnter = (idx: number, el: HTMLDivElement) => {
    const pending = fadeTimersRef.current.get(idx);
    if (pending !== undefined) {
      window.clearTimeout(pending);
      fadeTimersRef.current.delete(idx);
    }
    el.classList.add('is-active');
  };

  const handleCellLeave = (idx: number, el: HTMLDivElement) => {
    const pending = fadeTimersRef.current.get(idx);
    if (pending !== undefined) {
      window.clearTimeout(pending);
    }
    const timer = window.setTimeout(() => {
      el.classList.remove('is-active');
      fadeTimersRef.current.delete(idx);
    }, 150);
    fadeTimersRef.current.set(idx, timer);
  };

  const totalCells = gridDims.cols * gridDims.rows;

  return (
    <div
      ref={gridRef}
      aria-hidden="true"
      className="trail-grid-overlay"
      style={{ gridTemplateColumns: `repeat(${gridDims.cols}, var(--trail-cell, 76px))` }}
    >
      {Array.from({ length: totalCells }, (_, idx) => {
        const tileIndex = (idx * 5 + Math.floor(idx / gridDims.cols) * 3) % TRAIL_TILES.length;
        const tile = TRAIL_TILES[tileIndex]!;
        const Icon = tile.icon;
        return (
          <div
            key={idx}
            ref={(node) => {
              cellRefs.current[idx] = node;
            }}
            onMouseEnter={(e) => handleCellEnter(idx, e.currentTarget)}
            onMouseLeave={(e) => handleCellLeave(idx, e.currentTarget)}
            className="trail-cell"
          >
            <div className={`trail-tile ${tile.tileClass}`}>
              <Icon className="h-5 w-5 shrink-0" strokeWidth={1.85} />
              <span className="mt-1 font-sans text-[10px] font-semibold tracking-tight leading-none">
                {tile.label}
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
}

interface TestimonialFlyCard {
  name: string;
  role: string;
  quote: string;
  wave: 1 | 2 | 3;
  dx: number;
  dy: number;
  posClass: string;
}

const TESTIMONIAL_CLOUD_CARDS: TestimonialFlyCard[] = [
  // Wave 1 (perimeter outer corners)
  {
    name: 'Aarav Mehta',
    role: 'CS Undergrad · Lost Headphones',
    quote:
      'Matched my Sony XM5 headphones in under 20 minutes with transparent attribute weights.',
    wave: 1,
    dx: -260,
    dy: -180,
    posClass: 'md:left-[6%] md:top-[11%]'
  },
  {
    name: 'Priya Nair',
    role: 'EE Senior · Finder',
    quote:
      'Added one private sticker challenge and verified the true owner without awkward back-and-forth.',
    wave: 1,
    dx: 260,
    dy: -175,
    posClass: 'md:right-[6%] md:top-[12%]'
  },
  {
    name: 'Meera Krishnan',
    role: 'Architecture Studio',
    quote: 'Minor typo on my engraved key tag cleared cleanly thanks to semantic verification.',
    wave: 1,
    dx: -260,
    dy: 185,
    posClass: 'md:left-[7%] md:bottom-[12%]'
  },
  {
    name: 'Kabir Sharma',
    role: 'Hostel Block C Representative',
    quote: 'Explainable attribute scores build instant trust across dorms and academic blocks.',
    wave: 1,
    dx: 260,
    dy: 190,
    posClass: 'md:right-[7%] md:bottom-[11%]'
  },
  // Wave 2 (mid-left and mid-right outer lanes)
  {
    name: 'Dr. Rohan Kapoor',
    role: 'Physics Faculty',
    quote: 'Zero plaintext clue leaks stopped three false claims before my inbox was touched.',
    wave: 2,
    dx: -320,
    dy: -80,
    posClass: 'md:left-[3%] md:top-[28%]'
  },
  {
    name: 'Campus Security Desk',
    role: 'Central Custody Team',
    quote: 'Expiring single-use handover codes give every physical return a clean audit trail.',
    wave: 2,
    dx: 320,
    dy: -85,
    posClass: 'md:right-[3%] md:top-[27%]'
  },
  {
    name: 'Ananya Deshmukh',
    role: 'Student Center Desk',
    quote: 'Capturing a required found-item photo right from mobile camera upload takes seconds.',
    wave: 2,
    dx: -310,
    dy: 90,
    posClass: 'md:left-[4%] md:bottom-[26%]'
  },
  {
    name: 'Siddharth Rao',
    role: 'Mechanical Dept',
    quote: 'Phone numbers stay hidden until verification passes, then WhatsApp links open cleanly.',
    wave: 2,
    dx: 310,
    dy: 95,
    posClass: 'md:right-[4%] md:bottom-[25%]'
  },
  // Wave 3 (upper/lower staggered perimeter lanes)
  {
    name: 'Neha Kulkarni',
    role: 'Main Library Staff',
    quote: 'Atomic claim reservation guarantees two claimants never fight over the same item.',
    wave: 3,
    dx: -185,
    dy: -235,
    posClass: 'md:left-[14%] md:top-[8%]'
  },
  {
    name: 'Devansh Iyer',
    role: 'Biotech Grad Student',
    quote: 'My lab badge surfaced automatically from two zones away with timeline compatibility.',
    wave: 3,
    dx: 185,
    dy: -235,
    posClass: 'md:right-[14%] md:top-[8%]'
  },
  {
    name: 'Riya Chatterjee',
    role: 'Design Studio',
    quote: 'Confidential private evidence stays locked behind server-side authorization only.',
    wave: 3,
    dx: -185,
    dy: 235,
    posClass: 'md:left-[15%] md:bottom-[8%]'
  },
  {
    name: 'Arjun Malhotra',
    role: 'Athletics Coordinator',
    quote: 'Reclaimed a lost team stopwatch bag before evening practice wrapped up.',
    wave: 3,
    dx: 185,
    dy: 235,
    posClass: 'md:right-[15%] md:bottom-[8%]'
  }
];

const ECOSYSTEM_CARDS = [
  {
    mark: '01',
    tag: '01 / MATCHING',
    title: 'Smart Matching',
    description:
      'Deterministic multi-attribute scoring across category, text tokens, campus zone, colour, brand/model, and incident window.',
    cta: 'Open Matches',
    to: '/matches',
    accent: 'text-[#00D09C]'
  },
  {
    mark: '02',
    tag: '02 / PROTECTION',
    title: 'Zero-Leak Vault',
    description:
      'Confidential ownership challenges use HMAC verification and AES-256-GCM encryption so expected answers stay hidden forever.',
    cta: 'Inspect Claims',
    to: '/claims',
    accent: 'text-[#8B96FF]'
  },
  {
    mark: '03',
    tag: '03 / HANDOVER',
    title: 'Verified Handover',
    description:
      'Auto-approved claims unlock single-use confirmation codes, WhatsApp meetup coordination, and an immutable recovery trail.',
    cta: 'Explore Campus Feed',
    to: '/explore',
    accent: 'text-[#C8E47C]'
  }
];

const MARQUEE_CARDS = [
  {
    zone: 'Main Library',
    headline: 'Silent wings & study desks',
    stat: 'High Match Accuracy',
    bgClass: 'bg-[#D1F4EA] text-[#04241B]',
    tiltClass: '-rotate-1'
  },
  {
    zone: 'Engineering Block',
    headline: 'Calculators, chargers & IDs',
    stat: 'Rapid Photo Intake',
    bgClass: 'bg-[#4F58E2] text-white',
    tiltClass: 'rotate-1'
  },
  {
    zone: 'Student Center',
    headline: 'Wallets & everyday bags',
    stat: 'Custody Verified',
    bgClass: 'bg-[#FEF3C7] text-[#451A03]',
    tiltClass: '-rotate-1'
  },
  {
    zone: 'Cafeteria & Dining',
    headline: 'Earbuds, tumblers & keys',
    stat: 'Semantic Matching',
    bgClass: 'bg-[#FFE4E6] text-[#4C0519]',
    tiltClass: 'rotate-1'
  },
  {
    zone: 'Campus Security',
    headline: 'Protected high-value custody',
    stat: '72h Handover Code',
    bgClass: 'bg-[#121620] text-white',
    tiltClass: '-rotate-1'
  },
  {
    zone: 'Science Building',
    headline: 'Lab cards & notebooks',
    stat: 'Zero-Leak Prompts',
    bgClass: 'bg-[#E3F7F0] text-[#024A36]',
    tiltClass: 'rotate-1'
  },
  {
    zone: 'Hostel Quads',
    headline: 'Room keys & smart bands',
    stat: 'WhatsApp Coordination',
    bgClass: 'bg-[#EEF2FF] text-[#1E1B4B]',
    tiltClass: '-rotate-1'
  },
  {
    zone: 'Sports Complex',
    headline: 'Duffel bags & watches',
    stat: 'Auditable Return Log',
    bgClass: 'bg-[#1F2937] text-[#F9FAFB]',
    tiltClass: 'rotate-1'
  }
];

function LaurelWreath({ side }: { side: 'left' | 'right' }) {
  return (
    <svg
      viewBox="0 0 40 72"
      className={`h-14 w-8 shrink-0 text-[#028463] ${side === 'right' ? '-scale-x-100' : ''}`}
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M32 64C17 55 11 40 13 18C14 12 16 7 19 4"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <ellipse
        cx="14"
        cy="48"
        rx="6"
        ry="3"
        transform="rotate(-28 14 48)"
        fill="currentColor"
        opacity="0.22"
      />
      <ellipse
        cx="11"
        cy="36"
        rx="6"
        ry="3"
        transform="rotate(-12 11 36)"
        fill="currentColor"
        opacity="0.32"
      />
      <ellipse
        cx="11"
        cy="24"
        rx="5.5"
        ry="2.8"
        transform="rotate(10 11 24)"
        fill="currentColor"
        opacity="0.45"
      />
      <ellipse
        cx="15"
        cy="13"
        rx="5"
        ry="2.6"
        transform="rotate(28 15 13)"
        fill="currentColor"
        opacity="0.65"
      />
    </svg>
  );
}

export default function LandingPage() {
  const { user } = useAuth();
  const [activeShowcaseStep, setActiveShowcaseStep] = useState(0);
  const [feedTab, setFeedTab] = useState<ReportFilterTab>('All');
  const [selectedItemId, setSelectedItemId] = useState<string>(RECENT_FEED_ITEMS[0]!.id);
  const [hoverMorphActive, setHoverMorphActive] = useState(false);
  const [pinnedDetailOpen, setPinnedDetailOpen] = useState(false);
  const [activeStage, setActiveStage] = useState<RecoveryStageId>('Matched');

  const root = useRef<HTMLDivElement>(null);
  const scoreCounterRef = useRef<HTMLSpanElement>(null);
  const bentoTrendPathRef = useRef<SVGPathElement>(null);
  const stageTrendPathRef = useRef<SVGPathElement>(null);
  const desktopScreenRef = useRef<HTMLDivElement>(null);
  const mobileScreenRef = useRef<HTMLDivElement>(null);
  const trustFinaleRef = useRef<HTMLElement>(null);
  const leftSplitRef = useRef<HTMLSpanElement>(null);
  const rightSplitRef = useRef<HTMLSpanElement>(null);
  const trustSubRef = useRef<HTMLParagraphElement>(null);
  const communityCounterRef = useRef<HTMLSpanElement>(null);
  const logoGlowEmblemRef = useRef<HTMLDivElement>(null);
  const logoGlowHaloRef = useRef<HTMLDivElement>(null);
  const finaleCopyRef = useRef<HTMLDivElement>(null);
  const trustTimelineProgressRef = useRef(0);
  const showcaseTriggerRef = useRef<ScrollTrigger | null>(null);
  const lastShowcaseStepRef = useRef(0);

  const activeShowcase = SHOWCASE_STEPS[activeShowcaseStep] ?? SHOWCASE_STEPS[0]!;
  const currentStage = RECOVERY_STAGES.find((s) => s.id === activeStage) ?? RECOVERY_STAGES[1]!;

  const filteredItems =
    feedTab === 'All'
      ? RECENT_FEED_ITEMS
      : RECENT_FEED_ITEMS.filter((item) => item.status === feedTab);

  const activeFeedItem =
    RECENT_FEED_ITEMS.find((i) => i.id === selectedItemId) ??
    filteredItems[0] ??
    RECENT_FEED_ITEMS[0]!;

  const showDetailView = hoverMorphActive || pinnedDetailOpen;

  function handleSelectShowcaseStep(index: number) {
    lastShowcaseStepRef.current = index;
    setActiveShowcaseStep(index);

    const trigger = showcaseTriggerRef.current;
    if (trigger && typeof window !== 'undefined' && window.innerWidth >= 1024) {
      const span = trigger.end - trigger.start;
      const targetY = trigger.start + ((index + 0.12) / SHOWCASE_STEPS.length) * span;
      window.scrollTo({ top: targetY, behavior: 'smooth' });
    }
  }

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    gsap.registerPlugin(ScrollTrigger);

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const mm = gsap.matchMedia();

    const ctx = gsap.context(() => {
      // 1. Theme-Aware Sticky Header across [data-theme="dark"] & dynamic trust-finale dark flip
      const darkSections = gsap.utils.toArray<HTMLElement>('[data-theme="dark"]');
      const syncHeaderTheme = () => {
        const probeY = 72;
        const trustEl = trustFinaleRef.current;
        if (trustEl) {
          const trustRect = trustEl.getBoundingClientRect();
          if (
            trustRect.top <= probeY &&
            trustRect.bottom > probeY &&
            trustTimelineProgressRef.current >= 0.62
          ) {
            document.documentElement.dataset.headerTheme = 'dark';
            return;
          }
        }
        const inDarkBand = darkSections.some((section) => {
          const rect = section.getBoundingClientRect();
          return rect.top <= probeY && rect.bottom > probeY;
        });
        document.documentElement.dataset.headerTheme = inDarkBand ? 'dark' : 'light';
      };

      ScrollTrigger.create({
        start: 0,
        end: 'max',
        onUpdate: syncHeaderTheme
      });
      syncHeaderTheme();

      if (prefersReducedMotion) {
        if (scoreCounterRef.current) scoreCounterRef.current.textContent = '94.6%';
        if (communityCounterRef.current) communityCounterRef.current.textContent = '12,480';
        return;
      }

      // 2. Hero Refresh Entrance Timeline (Word-by-word blur-to-focus reveal)
      const heroTl = gsap.timeline({ delay: 0.12 });
      heroTl
        .fromTo(
          '.hero-word',
          { opacity: 0, y: 14, filter: 'blur(16px)', willChange: 'transform, opacity, filter' },
          {
            opacity: 1,
            y: 0,
            filter: 'blur(0px)',
            duration: 0.55,
            stagger: 0.12,
            ease: 'power3.out',
            clearProps: 'filter,willChange,transform',
            onComplete: () => {
              gsap.set('.hero-word', { clearProps: 'filter,willChange,transform' });
            }
          },
          0
        )
        .fromTo(
          '.hero-campus-wrap',
          { opacity: 0, y: 18 },
          {
            opacity: 1,
            y: 0,
            duration: 0.75,
            ease: 'power2.out',
            clearProps: 'transform,opacity'
          },
          0.1
        )
        .fromTo(
          '.home-hero .home-cta',
          { opacity: 0, y: 12, scale: 0.98 },
          {
            opacity: 1,
            y: 0,
            scale: 1,
            duration: 0.45,
            ease: 'power2.out',
            clearProps: 'transform,opacity'
          },
          0.22
        );

      // Scrubbed Hero Campus Illustration Parallax
      gsap.to('.campus-parallax-wrap', {
        y: -26,
        scale: 1.035,
        ease: 'none',
        scrollTrigger: {
          trigger: '.home-hero',
          start: 'top top',
          end: 'bottom top',
          scrub: 0.75
        }
      });

      // Laurel-Wreath Trust Badge Reveal
      gsap.from('.home-trust', {
        scale: 0.9,
        y: 18,
        opacity: 0,
        duration: 0.7,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
        scrollTrigger: {
          trigger: '.home-trust',
          start: 'top 88%',
          once: true
        }
      });

      // 3. Bento Live Match Counter + SVG Line Draw
      if (bentoTrendPathRef.current) {
        const len = bentoTrendPathRef.current.getTotalLength?.() ?? 340;
        gsap.set(bentoTrendPathRef.current, { strokeDasharray: len, strokeDashoffset: len });
        gsap.to(bentoTrendPathRef.current, {
          strokeDashoffset: 0,
          duration: 1.25,
          ease: 'power2.out',
          scrollTrigger: {
            trigger: '.home-discover',
            start: 'top 78%',
            once: true
          }
        });
      }

      if (scoreCounterRef.current) {
        const counterObj = { value: 0 };
        gsap.to(counterObj, {
          value: 94.6,
          duration: 1.35,
          ease: 'power2.out',
          onUpdate: () => {
            if (scoreCounterRef.current) {
              scoreCounterRef.current.textContent = `${counterObj.value.toFixed(1)}%`;
            }
          },
          scrollTrigger: {
            trigger: '.home-discover',
            start: 'top 78%',
            once: true
          }
        });
      }

      // 4. Phase 2 — Dark Section Headline Entrance
      gsap.from('.dark-showcase-headline', {
        y: 30,
        opacity: 0,
        duration: 0.75,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
        scrollTrigger: {
          trigger: '.dark-showcase-headline',
          start: 'top 86%',
          once: true
        }
      });

      // 6. Phase 2 — Pinned Split-Screen Dual-Device Showcase (~320vh on desktop)
      mm.add('(min-width: 1024px)', () => {
        const trigger = ScrollTrigger.create({
          trigger: '.dark-pinned-stage',
          start: 'top 92px',
          end: '+=240%',
          pin: true,
          scrub: true,
          onUpdate: (self) => {
            const idx = Math.min(
              SHOWCASE_STEPS.length - 1,
              Math.floor(self.progress * SHOWCASE_STEPS.length)
            );
            if (idx !== lastShowcaseStepRef.current) {
              lastShowcaseStepRef.current = idx;
              setActiveShowcaseStep(idx);
            }
          }
        });
        showcaseTriggerRef.current = trigger;
        return () => {
          showcaseTriggerRef.current = null;
          trigger.kill();
        };
      });

      // 7. Phase 2 — Sticky Colored Feature Cards Scale + Inner Phone Parallax
      gsap.utils.toArray<HTMLElement>('.simple-card').forEach((card) => {
        gsap.from(card, {
          scale: 0.95,
          opacity: 0.82,
          duration: 0.7,
          ease: 'power2.out',
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: card,
            start: 'top 86%',
            once: true
          }
        });

        const phone = card.querySelector<HTMLElement>('.simple-card-phone');
        if (phone) {
          gsap.fromTo(
            phone,
            { y: 20 },
            {
              y: -12,
              ease: 'none',
              scrollTrigger: {
                trigger: card,
                start: 'top bottom',
                end: 'bottom top',
                scrub: 0.75
              }
            }
          );
        }
      });

      // 8. Unified Pinned 3D Z-Axis Fly-Through, Text-Split Inversion & Logo Emergence
      if (communityCounterRef.current && trustFinaleRef.current) {
        const communityCountObj = { value: 0 };
        gsap.to(communityCountObj, {
          value: 12480,
          duration: 1.4,
          ease: 'power2.out',
          onUpdate: () => {
            if (communityCounterRef.current) {
              communityCounterRef.current.textContent = Math.round(
                communityCountObj.value
              ).toLocaleString('en-US');
            }
          },
          scrollTrigger: {
            trigger: trustFinaleRef.current,
            start: 'top 80%',
            once: true
          }
        });
      }

      mm.add('(min-width: 768px)', () => {
        const stageEl = trustFinaleRef.current;
        if (!stageEl) return;

        const waveWindows: Record<number, { enter: number; hold: number; exit: number; end: number }> = {
          1: { enter: 0.0, hold: 0.08, exit: 0.16, end: 0.25 },
          2: { enter: 0.15, hold: 0.24, exit: 0.33, end: 0.42 },
          3: { enter: 0.31, hold: 0.4, exit: 0.49, end: 0.58 }
        };

        const masterTl = gsap.timeline({
          scrollTrigger: {
            trigger: stageEl,
            start: 'top top',
            end: '+=420%',
            pin: true,
            scrub: 0.6,
            anticipatePin: 1,
            onUpdate: (self) => {
              trustTimelineProgressRef.current = self.progress;
              syncHeaderTheme();
            }
          }
        });

        // Establish normalized 1.00 timeline duration
        masterTl.to({}, { duration: 1 }, 0);

        // Stage 1 (0.00 -> 0.58): 3 Z-depth waves flying radially outward toward camera
        const cards = gsap.utils.toArray<HTMLElement>('.trust-card');
        cards.forEach((card) => {
          const wave = Number(card.dataset.wave || '1');
          const dx = Number(card.dataset.dx || '0');
          const dy = Number(card.dataset.dy || '0');
          const w = waveWindows[wave] ?? waveWindows[1]!;

          masterTl.fromTo(
            card,
            {
              x: -dx * 0.18,
              y: -dy * 0.18,
              scale: 0.52,
              opacity: 0,
              filter: 'blur(2px)'
            },
            {
              x: 0,
              y: 0,
              scale: 0.92,
              opacity: 1,
              filter: 'blur(0px)',
              duration: w.hold - w.enter,
              ease: 'power2.out'
            },
            w.enter
          );

          masterTl.to(
            card,
            {
              x: dx * 0.08,
              y: dy * 0.08,
              scale: 1.0,
              opacity: 1,
              duration: w.exit - w.hold,
              ease: 'none'
            },
            w.hold
          );

          masterTl.to(
            card,
            {
              x: dx * 1.45,
              y: dy * 1.45,
              scale: 1.45,
              opacity: 0,
              duration: w.end - w.exit,
              ease: 'power2.in'
            },
            w.exit
          );
        });

        // Stage 2 (0.60 -> 0.78): Pure Black Flip, Horizontal Text Split & /campus-logo.png Emergence
        masterTl.fromTo(
          stageEl,
          { backgroundColor: '#ffffff', color: '#1d2b2f' },
          { backgroundColor: '#000000', color: '#ffffff', duration: 0.06, ease: 'power1.inOut' },
          0.6
        );

        if (trustSubRef.current) {
          masterTl.fromTo(
            trustSubRef.current,
            { color: '#56625c', opacity: 1, y: 0 },
            { color: '#94a3b8', opacity: 1, duration: 0.04, ease: 'none' },
            0.6
          );
          masterTl.to(
            trustSubRef.current,
            { opacity: 0, y: 14, duration: 0.08, ease: 'power2.in' },
            0.64
          );
        }

        if (leftSplitRef.current && rightSplitRef.current) {
          masterTl.fromTo(
            leftSplitRef.current,
            { x: 0, opacity: 1 },
            { x: -110, opacity: 0, duration: 0.12, ease: 'power2.inOut' },
            0.64
          );
          masterTl.fromTo(
            rightSplitRef.current,
            { x: 0, opacity: 1 },
            { x: 110, opacity: 0, duration: 0.12, ease: 'power2.inOut' },
            0.64
          );
        }

        if (logoGlowEmblemRef.current && logoGlowHaloRef.current) {
          masterTl.fromTo(
            logoGlowHaloRef.current,
            { scale: 0.2, opacity: 0, y: 0 },
            { scale: 1.18, opacity: 0.95, y: 0, duration: 0.12, ease: 'power2.out' },
            0.66
          );
          masterTl.fromTo(
            logoGlowEmblemRef.current,
            { scale: 0.12, opacity: 0, y: 0 },
            { scale: 1.1, opacity: 1, y: 0, duration: 0.12, ease: 'power2.out' },
            0.66
          );

          // Stage 3 (0.80 -> 1.00): Logo Lift & Finale Headline + CTA Reveal
          masterTl.to(
            logoGlowEmblemRef.current,
            { y: -80, scale: 0.96, duration: 0.12, ease: 'power2.inOut' },
            0.8
          );
          masterTl.to(
            logoGlowHaloRef.current,
            { y: -80, scale: 1.05, opacity: 0.85, duration: 0.12, ease: 'power2.inOut' },
            0.8
          );
        }

        if (finaleCopyRef.current) {
          masterTl.fromTo(
            finaleCopyRef.current,
            { autoAlpha: 0, y: 28 },
            { autoAlpha: 1, y: 0, duration: 0.11, ease: 'power3.out' },
            0.84
          );
        }

        return () => {
          trustTimelineProgressRef.current = 0;
          masterTl.scrollTrigger?.kill();
          masterTl.kill();
          syncHeaderTheme();
        };
      });

      // General Section Reveals
      gsap.utils.toArray<HTMLElement>('.gsap-reveal').forEach((el) => {
        gsap.from(el, {
          y: 26,
          opacity: 0,
          duration: 0.7,
          ease: 'power2.out',
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: el,
            start: 'top 86%',
            once: true
          }
        });
      });
    }, root);

    let resizeTimer: number | undefined;
    const handleResize = () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        ScrollTrigger.refresh();
      }, 150);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      window.clearTimeout(resizeTimer);
      mm.revert();
      ctx.revert();
      delete document.documentElement.dataset.headerTheme;
    };
  }, []);

  // Crossfade & slide synchronized Desktop + Mobile screens when active showcase step changes
  useEffect(() => {
    if (
      typeof window === 'undefined' ||
      typeof window.matchMedia !== 'function' ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    const targets = [desktopScreenRef.current, mobileScreenRef.current].filter(Boolean);
    if (targets.length === 0) return;

    gsap.fromTo(
      targets,
      { y: 18, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.42, ease: 'power2.out', stagger: 0.05, clearProps: 'transform,opacity' }
    );
  }, [activeShowcaseStep]);

  // Re-draw Interactive Recovery Phone SVG curve cleanly whenever stage tab changes
  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion || !stageTrendPathRef.current) return;

    const pathEl = stageTrendPathRef.current;
    const len = pathEl.getTotalLength?.() ?? 340;
    gsap.fromTo(
      pathEl,
      { strokeDasharray: len, strokeDashoffset: len * 0.45 },
      { strokeDashoffset: 0, duration: 0.55, ease: 'power2.out' }
    );
  }, [activeStage]);

  return (
    <PublicLayout>
      <div ref={root} className="reclaim-home">
        {/* 1. Hero Section */}
        <section className="home-hero">
          <h1 className="hero-title font-display text-[clamp(44px,5.8vw,76px)] font-semibold leading-[1.08] tracking-[-0.03em] text-[#12131A]">
            {['Reclaim', 'what’s', 'yours'].map((word, index) => (
              <span key={word}>
                {index > 0 ? ' ' : null}
                <span className="hero-word inline-block">{word}</span>
              </span>
            ))}
          </h1>
          <div className="hero-cta-wrap">
            <Link
              className="home-cta font-sans text-[15px] font-semibold tracking-[-0.01em] focus-ring"
              to={user ? '/dashboard' : '/register'}
            >
              {user ? 'Open workspace' : 'Get started'}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
          <div className="campus-parallax-wrap">
            <div className="hero-campus-wrap">
              <CampusIllustration />
            </div>
          </div>
        </section>

        {/* 2. Centered Laurel-Wreath Trust Badge */}
        <section className="home-trust" aria-label="Campus recovery trust badge">
          <LaurelWreath side="left" />
          <div>
            <h2 className="font-display text-[15px] font-semibold leading-[1.3] text-[#44475B]">
              Campus&apos;s #1 Recovery Platform
            </h2>
            <p className="font-sans text-[12px] font-normal text-[#7C7E8C]">
              Verified by Students &amp; Security
            </p>
          </div>
          <LaurelWreath side="right" />
        </section>

        {/* 3. Interactive 2-Column Bento Grid */}
        <section className="home-section gsap-reveal">
          <h2 className="home-heading font-display text-[clamp(30px,3.6vw,44px)] font-semibold leading-[1.15] tracking-[-0.025em] text-[#12131A]">
            Campus recovery at your fingertips
          </h2>

          <div className="home-bento-grid">
            {/* Left Column: Tall Live Match Card + Bottom Confidential Verification Card */}
            <div className="bento-col">
              <Link
                to="/explore"
                className="home-tile home-discover group flex flex-1 flex-col justify-between text-left focus-ring"
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h3 className="font-display text-[22px] font-semibold tracking-[-0.02em] text-[#1F222D]">
                      Lost &amp; Found Live Match
                    </h3>
                    <p className="home-tile-sub font-sans text-[13.5px] font-normal leading-[1.5] text-[#7C7E8C]">
                      Deterministic multi-attribute scoring &amp; live rank confidence
                    </p>
                  </div>
                  <span
                    aria-hidden="true"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border bg-surface-muted text-ink transition-transform duration-200 group-hover:translate-x-[3px] group-hover:-translate-y-[3px]"
                  >
                    <ArrowUpRight className="h-4 w-4" />
                  </span>
                </div>

                {/* Embedded Phone Mockup */}
                <div
                  className="report-preview mx-auto mt-7 w-full max-w-[270px] rounded-t-[28px] border border-b-0 border-border bg-white px-5 pt-3 pb-5 shadow-[0_6px_24px_rgba(29,43,47,0.06)] transition-transform duration-300 group-hover:-translate-y-1"
                  aria-hidden="true"
                >
                  <span className="mx-auto mb-4 block h-1 w-11 rounded-full bg-[#E5E7EB]" />
                  <div className="flex items-center justify-between font-mono text-[10px] font-semibold tracking-wider text-ink-subtle">
                    <span>RECLAIM MATCH</span>
                    <span className="rounded-full bg-[#EBF9F5] px-2 py-0.5 text-[#026D51]">
                      LIVE
                    </span>
                  </div>
                  <p className="mt-3 font-sans text-[11.5px] font-medium text-ink-muted">
                    Sony WH-1000XM5 Headphones
                  </p>
                  <div className="mt-1 flex items-baseline gap-2">
                    <span
                      ref={scoreCounterRef}
                      className="font-sans text-[22px] font-bold tracking-[-0.02em] text-[#1F222D] tabular-nums"
                    >
                      94.6%
                    </span>
                    <span className="font-sans text-[11.5px] font-medium text-[#028463]">
                      Strong match
                    </span>
                  </div>

                  <svg viewBox="0 0 250 92" className="mt-4 h-20 w-full overflow-visible">
                    <defs>
                      <linearGradient id="bentoLineFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#00D09C" stopOpacity="0.22" />
                        <stop offset="100%" stopColor="#00D09C" stopOpacity="0" />
                      </linearGradient>
                    </defs>
                    <path
                      d="M0 84 L32 76 L64 78 L96 54 L128 58 L160 36 L192 40 L224 14 L240 6 L240 92 L0 92 Z"
                      fill="url(#bentoLineFill)"
                    />
                    <path
                      ref={bentoTrendPathRef}
                      d="M0 84 L32 76 L64 78 L96 54 L128 58 L160 36 L192 40 L224 14 L240 6"
                      fill="none"
                      stroke="#00B386"
                      strokeWidth="3"
                      strokeLinecap="round"
                    />
                    <circle
                      cx="240"
                      cy="6"
                      r="7"
                      fill="#00D09C"
                      className="live-endpoint-ring"
                    />
                    <circle
                      cx="240"
                      cy="6"
                      r="4"
                      fill="#00B386"
                      stroke="#FFFFFF"
                      strokeWidth="1.5"
                    />
                  </svg>

                  <div className="mt-3 flex items-center justify-between border-t border-border pt-2.5 text-xs font-semibold text-[#026D51]">
                    <span>Inspect score breakdown</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </div>
                </div>
              </Link>

              {/* Bottom-Left Card: Confidential Verification */}
              <Link
                to="/reports/found/new"
                className="home-tile home-confidential confidential-watermark group flex items-center justify-between gap-6 text-left focus-ring"
              >
                <div className="max-w-xs">
                  <h3 className="font-display text-[22px] font-semibold tracking-[-0.02em] text-[#1F222D]">
                    Confidential Verification
                  </h3>
                  <p className="home-tile-sub font-sans text-[13.5px] font-normal leading-[1.5] text-[#7C7E8C]">
                    HMAC-hashed secret prompts &amp; AES-256-GCM encrypted evidence stay shielded.
                  </p>
                  <span className="mt-4 inline-flex items-center gap-1.5 font-sans text-[12.5px] font-semibold text-[#026D51]">
                    Protect a found item <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                </div>
                <div
                  aria-hidden="true"
                  className="shield-emblem relative flex h-24 w-24 shrink-0 items-center justify-center rounded-3xl border border-[#00D09C]/35 bg-white text-[#028463] shadow-sm"
                >
                  <Shield className="h-11 w-11" strokeWidth={1.6} />
                  <KeyRound className="absolute h-4 w-4 text-[#05291E]" strokeWidth={2.2} />
                </div>
              </Link>
            </div>

            {/* Right Column: Everyday Essentials + Hover-Morph Recent Campus Reports Phone */}
            <div className="bento-col">
              {/* Top-Right Card: Everyday Essentials */}
              <Link to="/explore" className="home-tile home-categories text-left focus-ring">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h3 className="font-display text-[22px] font-semibold tracking-[-0.02em] text-[#1F222D]">
                      Everyday essentials
                    </h3>
                    <p className="home-tile-sub font-sans text-[13.5px] font-normal leading-[1.5] text-[#7C7E8C]">
                      Electronics, keys, bags &amp; wallets organized by category
                    </p>
                  </div>
                  <ArrowUpRight className="h-5 w-5 shrink-0 text-ink-subtle" aria-hidden="true" />
                </div>

                <div className="mt-6 grid grid-cols-4 gap-3">
                  {[
                    { icon: Sparkles, label: 'Electronics', tint: 'bg-[#E3F7F0] text-[#026D51]' },
                    { icon: KeyRound, label: 'Keys', tint: 'bg-[#EEF2FF] text-[#3730A3]' },
                    { icon: Backpack, label: 'Bags', tint: 'bg-[#ECFDF5] text-[#065F46]' },
                    { icon: Wallet, label: 'Wallets', tint: 'bg-[#FEF3C7] text-[#92400E]' }
                  ].map(({ icon: Icon, label, tint }) => (
                    <div
                      key={label}
                      className="category-badge-card flex flex-col items-center rounded-2xl border border-border bg-white p-3.5 shadow-sm"
                    >
                      <span
                        className={`flex h-12 w-12 items-center justify-center rounded-xl ${tint}`}
                      >
                        <Icon className="h-6 w-6" strokeWidth={1.6} aria-hidden="true" />
                      </span>
                      <span className="mt-2.5 text-xs font-semibold text-ink">{label}</span>
                    </div>
                  ))}
                </div>
              </Link>

              {/* Middle-Right Tall Card: Recent Campus Reports — Hover-Morph Phone */}
              <article
                className="home-tile flex flex-1 flex-col justify-between text-left"
                onMouseEnter={() => setHoverMorphActive(true)}
                onMouseLeave={() => {
                  setHoverMorphActive(false);
                }}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-[22px] font-semibold tracking-[-0.02em] text-[#1F222D]">
                      Recent Campus Reports
                    </h3>
                    <span className="rounded-full bg-[#EBF9F5] px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#026D51]">
                      HOVER / SELECT
                    </span>
                  </div>
                  <p className="home-tile-sub font-sans text-[13.5px] font-normal leading-[1.5] text-[#7C7E8C]">
                    Preview live lost, found &amp; verified campus items with quick ownership claim
                  </p>
                </div>

                <div className="mt-5 rounded-[26px] border border-border bg-[#F8FAFC] p-4 shadow-inner">
                  {/* Tabbed Phone Filter Bar */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
                    <div className="flex gap-1" role="tablist" aria-label="Filter recent items">
                      {(['All', 'Found', 'Lost', 'Verified'] as const).map((tab) => {
                        const selected = feedTab === tab;
                        return (
                          <button
                            key={tab}
                            type="button"
                            role="tab"
                            aria-selected={selected}
                            onClick={() => {
                              setFeedTab(tab);
                              setPinnedDetailOpen(false);
                            }}
                            className={`rounded-full px-2.5 py-1 font-sans text-[11.5px] font-medium transition-colors focus-ring ${
                              selected
                                ? 'bg-[#1D2B2F] text-white'
                                : 'bg-white text-ink-muted hover:text-ink'
                            }`}
                          >
                            {tab}
                          </button>
                        );
                      })}
                    </div>
                    {pinnedDetailOpen && (
                      <button
                        type="button"
                        onClick={() => setPinnedDetailOpen(false)}
                        className="rounded font-sans text-[11.5px] font-medium text-[#026D51] hover:underline focus-ring"
                      >
                        Back to list
                      </button>
                    )}
                  </div>

                  {/* Crossfading Phone Screen Body */}
                  <div className="relative mt-3 min-h-[218px]">
                    <div
                      className={`space-y-2 transition-all duration-300 ${
                        showDetailView
                          ? 'pointer-events-none translate-y-2 opacity-0'
                          : 'translate-y-0 opacity-100'
                      }`}
                    >
                      {filteredItems.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            setSelectedItemId(item.id);
                            setPinnedDetailOpen(true);
                          }}
                          className="flex w-full items-center justify-between rounded-xl border border-border bg-white px-3.5 py-2.5 text-left transition-colors hover:border-[#00D09C] focus-ring"
                        >
                          <div className="min-w-0 pr-2">
                            <p className="truncate font-sans text-[11.5px] font-medium text-[#1F222D]">
                              {item.title}
                            </p>
                            <p className="truncate font-sans text-[11px] font-normal tabular-nums text-[#7C7E8C]">
                              {item.zone} · {item.timeAgo}
                            </p>
                          </div>
                          <span
                            className={`shrink-0 rounded-full px-2 py-0.5 font-sans text-[10.5px] font-semibold ${
                              item.status === 'Verified'
                                ? 'bg-[#D1F4EA] text-[#01523D]'
                                : item.status === 'Found'
                                  ? 'bg-[#EBF9F5] text-[#026D51]'
                                  : 'bg-[#EEF2FF] text-[#3730A3]'
                            }`}
                          >
                            {item.status}
                          </span>
                        </button>
                      ))}
                    </div>

                    <div
                      className={`absolute inset-0 flex flex-col justify-between rounded-2xl border border-[#00D09C]/40 bg-white p-4 shadow-sm transition-all duration-300 ${
                        showDetailView
                          ? 'translate-y-0 opacity-100'
                          : 'pointer-events-none translate-y-2 opacity-0'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="rounded-full bg-[#EBF9F5] px-2.5 py-0.5 font-sans text-[10.5px] font-semibold uppercase tracking-wider text-[#026D51]">
                            {activeFeedItem.status} · {activeFeedItem.category}
                          </span>
                          <span className="font-mono text-[10px] font-medium tabular-nums text-[#7C7E8C]">
                            {activeFeedItem.timeAgo}
                          </span>
                        </div>
                        <h4 className="mt-3 font-display text-[16px] font-semibold text-[#1F222D]">
                          {activeFeedItem.title}
                        </h4>
                        <p className="mt-1 flex items-center gap-1.5 font-sans text-[11.5px] font-normal text-[#7C7E8C]">
                          <MapPin className="h-3.5 w-3.5 text-[#028463]" aria-hidden="true" />
                          {activeFeedItem.zone}
                        </p>
                        <div className="mt-3 rounded-lg bg-[#F8FAFC] px-3 py-2 font-sans text-[11.5px] text-ink-muted">
                          <span className="font-semibold text-[#1F222D]">Verification Ready: </span>
                          {activeFeedItem.clueLabel}
                        </div>
                      </div>

                      <div className="mt-4 flex items-center justify-between gap-3">
                        <Link
                          to="/explore"
                          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-[#00D09C] px-4 py-2 text-xs font-bold text-[#05291E] transition-colors hover:bg-[#04B488] focus-ring"
                        >
                          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                          Verify Ownership
                        </Link>
                      </div>
                    </div>
                  </div>
                </div>
              </article>
            </div>
          </div>
        </section>

        {/* 4. Interactive Cursor-Trail Grid & Centered Recovery Phone */}
        <section className="home-steps relative overflow-hidden bg-white">
          <InteractiveTrailGrid />

          <div className="home-section relative z-10 pointer-events-none">
            <div className="gsap-reveal mx-auto max-w-2xl pointer-events-auto">
              <h2 className="home-heading font-display text-[clamp(32px,3.8vw,46px)] font-semibold leading-[1.15] tracking-[-0.025em] text-[#12131A]">
                Find your way back, step by step
              </h2>
              <p className="home-subheading font-sans text-[16px] font-normal text-[#6B7280]">
                A few small details. A whole lot of possibility.
              </p>
              <Link
                to="/reports/lost/new"
                className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#00D09C] px-6 py-2.5 font-sans text-[14px] font-semibold tracking-[-0.01em] text-[#12131A] transition-colors hover:bg-[#04B488] focus-ring"
              >
                Start a report <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>

            <div className="steps-phone-stage relative mt-14 flex justify-center">
              {/* Centered Interactive Recovery Phone Card */}
              <div className="pointer-events-auto mx-auto w-full max-w-[340px]">
                <div className="rounded-[32px] border-2 border-[#E5E7EB] bg-white p-6 text-left shadow-[0_18px_48px_rgba(29,43,47,0.09)]">
                  <span className="mx-auto mb-4 block h-1.5 w-12 rounded-full bg-[#E5E7EB]" />
                  <div className="flex items-center justify-between font-sans text-[11.5px] font-normal text-[#7C7E8C]">
                    <span>{currentStage.badge}</span>
                    <span className="font-medium text-[#7C7E8C]">RECLAIM</span>
                  </div>
                  <p className="mt-3 font-display text-[16px] font-semibold text-[#1F222D]">
                    {currentStage.headline}
                  </p>
                  <div className="mt-1 flex flex-wrap items-baseline gap-2">
                    <p className="font-sans text-[24px] font-bold text-[#1F222D] tabular-nums">
                      {currentStage.stat}
                    </p>
                    <span className="font-sans text-[12px] font-medium text-[#00B386] tabular-nums">
                      {currentStage.delta}
                    </span>
                  </div>
                  <p className="mt-1 font-sans text-[11.5px] font-normal text-[#7C7E8C]">
                    {currentStage.sublabel}
                  </p>

                  <svg viewBox="0 0 240 96" className="mt-5 h-24 w-full overflow-visible">
                    <defs>
                      <linearGradient id="stageFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#00D09C" stopOpacity="0.22" />
                        <stop offset="100%" stopColor="#00D09C" stopOpacity="0" />
                      </linearGradient>
                    </defs>
                    <path d={`${currentStage.path} L240 96 L0 96 Z`} fill="url(#stageFill)" />
                    <path
                      ref={stageTrendPathRef}
                      d={currentStage.path}
                      fill="none"
                      stroke="#00B386"
                      strokeWidth="3"
                      strokeLinecap="round"
                    />
                    <circle
                      cx={currentStage.endX}
                      cy={currentStage.endY}
                      r="6"
                      fill="#00D09C"
                      className="live-endpoint-ring"
                    />
                    <circle
                      cx={currentStage.endX}
                      cy={currentStage.endY}
                      r="3.5"
                      fill="#00B386"
                      stroke="#FFFFFF"
                      strokeWidth="1.5"
                    />
                  </svg>

                  <div
                    className="mt-4 grid grid-cols-4 gap-1 rounded-xl bg-[#F3F4F6] p-1"
                    role="tablist"
                    aria-label="Recovery stage preview"
                  >
                    {RECOVERY_STAGES.map((stage) => {
                      const isSelected = stage.id === activeStage;
                      return (
                        <button
                          key={stage.id}
                          type="button"
                          role="tab"
                          aria-selected={isSelected}
                          onClick={() => setActiveStage(stage.id)}
                          className={`rounded-lg py-1.5 font-sans text-[11px] font-semibold transition-colors focus-ring ${
                            isSelected
                              ? 'bg-white text-[#1D2B2F] shadow-sm'
                              : 'text-ink-muted hover:text-[#1D2B2F]'
                          }`}
                        >
                          {stage.id}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            {/* Concise 3-Step Summary */}
            <div className="steps-grid gsap-reveal pointer-events-auto">
              {[
                {
                  icon: Search,
                  title: 'Tell us what’s missing',
                  text: 'Add a photo, a description and where you last saw it.'
                },
                {
                  icon: Sparkles,
                  title: 'Discover a connection',
                  text: 'Review potential matches and the details they have in common.'
                },
                {
                  icon: ShieldCheck,
                  title: 'Make it yours again',
                  text: 'Verify ownership, arrange a meetup and confirm the return.'
                }
              ].map(({ icon: Icon, title, text }, i) => (
                <article key={title}>
                  <span className="step-number">0{i + 1}</span>
                  <Icon size={36} strokeWidth={1.4} aria-hidden="true" />
                  <h3>{title}</h3>
                  <p>{text}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* 5. Phase 2 — Full-Bleed Dark Pinned Split-Screen & Sticky Feature Stack */}
        <section
          data-theme="dark"
          className="home-dark relative bg-[#0B0D12] text-[#F5F6F7] bg-[radial-gradient(ellipse_55%_40%_at_75%_18%,rgba(0,208,156,0.10),transparent),radial-gradient(ellipse_45%_35%_at_18%_78%,rgba(93,107,255,0.12),transparent)]"
        >
          <div className="mx-auto max-w-7xl px-4 py-24 sm:px-6 lg:px-8 lg:py-28">
            <h2 className="home-heading dark-showcase-headline font-display text-[clamp(34px,4vw,48px)] font-semibold leading-[1.14] tracking-[-0.025em] text-[#FFFFFF]">
              A smarter way to bring things back
            </h2>

            {/* Pinned Split-Screen Dual-Device Stage */}
            <div className="dark-pinned-stage mt-14 grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
              {/* Left Column (5 cols): 4 Vertical Narrative Steps */}
              <div className="space-y-4 lg:col-span-5" role="region" aria-label="Recovery showcase steps">
                {SHOWCASE_STEPS.map((step, idx) => {
                  const isActive = idx === activeShowcaseStep;
                  return (
                    <div
                      key={step.id}
                      className={`rounded-2xl border p-5 transition-all duration-300 ${
                        isActive
                          ? 'border-[#00D09C]/55 bg-[#121620] shadow-[0_12px_32px_rgba(0,208,156,0.08)]'
                          : 'border-white/10 bg-white/[0.02] hover:border-white/25'
                      }`}
                    >
                      <button
                        type="button"
                        aria-pressed={isActive}
                        onClick={() => handleSelectShowcaseStep(idx)}
                        className="w-full rounded text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00D09C]"
                      >
                        <span
                          className={`font-mono text-[10.5px] font-medium uppercase tracking-widest transition-colors duration-300 ${
                            isActive ? 'text-[#00D09C]' : 'text-[rgba(255,255,255,0.35)]'
                          }`}
                        >
                          {step.tag}
                        </span>
                        <span
                          className={`mt-1.5 block font-display text-[clamp(24px,2.3vw,32px)] font-semibold leading-[1.22] tracking-[-0.02em] transition-colors duration-300 ${
                            isActive ? 'text-[#FFFFFF]' : 'text-[rgba(255,255,255,0.22)]'
                          }`}
                        >
                          {step.title}
                        </span>
                      </button>

                      <div className="mt-3.5">
                        <Link
                          to={step.to}
                          className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 font-sans text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00D09C] ${
                            isActive
                              ? 'bg-[#00D09C] text-[#12131A] hover:bg-[#3CE5BA]'
                              : 'border border-white/15 bg-white/5 text-white/60 hover:border-white/35 hover:text-white'
                          }`}
                        >
                          {step.cta}
                          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Right Column (7 cols): Overlapping Desktop Window + Mobile Frame */}
              <div className="relative lg:col-span-7" aria-live="polite">
                {/* Back-Right Desktop Dashboard Window */}
                <div
                  ref={desktopScreenRef}
                  className="ml-auto w-full max-w-[580px] rounded-3xl border border-white/15 bg-[#11151E] p-6 font-sans tabular-nums shadow-[0_28px_80px_rgba(0,0,0,0.65)] sm:p-7"
                >
                  <div className="flex items-center justify-between border-b border-white/10 pb-4">
                    <div className="flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rounded-full bg-rose-400" />
                      <span className="h-2.5 w-2.5 rounded-full bg-amber-300" />
                      <span className="h-2.5 w-2.5 rounded-full bg-[#00D09C]" />
                      <span className="ml-2 font-mono text-[11px] font-medium text-slate-300">
                        reclaim.campus / {activeShowcase.id}
                      </span>
                    </div>
                    <span className="rounded-full bg-[#00D09C]/15 px-3 py-0.5 font-mono text-[10.5px] font-semibold text-[#00D09C]">
                      {activeShowcase.desktopBadge}
                    </span>
                  </div>

                  <div className="mt-5 flex flex-wrap items-baseline justify-between gap-3">
                    <div>
                      <p className="font-sans text-[11px] font-semibold uppercase tracking-wider text-slate-300">
                        {activeShowcase.desktopTitle}
                      </p>
                      <p className="mt-1 font-display text-2xl font-bold text-white tabular-nums sm:text-3xl">
                        {activeShowcase.desktopMetric}
                      </p>
                    </div>
                    <p className="font-sans text-[11px] font-normal text-[#71DFBD]">
                      {activeShowcase.desktopSub}
                    </p>
                  </div>

                  <div className="mt-5 space-y-2.5 pb-12 sm:pb-8">
                    {activeShowcase.desktopRows.map((row) => (
                      <div
                        key={row.label}
                        className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#161B26] px-4 py-3 font-sans text-[11px] tabular-nums"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-white">{row.label}</p>
                          <p className="truncate text-[11px] text-slate-300">{row.meta}</p>
                        </div>
                        <span className="shrink-0 font-mono text-[11px] font-semibold tabular-nums text-[#00D09C]">
                          {row.status}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Front-Left Overlapping Mobile App Frame */}
                <div
                  ref={mobileScreenRef}
                  className="relative z-10 -mt-12 w-full max-w-[270px] rounded-[28px] border-2 border-white/20 bg-[#0D1119] p-5 font-sans text-[11px] tabular-nums shadow-[0_24px_60px_rgba(0,0,0,0.8)] sm:-mt-28 sm:ml-2"
                >
                  <span className="mx-auto mb-3 block h-1 w-10 rounded-full bg-white/20" />
                  <div className="flex items-center justify-between font-mono text-[10.5px] font-semibold">
                    <span className="text-slate-300">{activeShowcase.mobileTitle}</span>
                    <span className="rounded-full bg-[#00D09C]/20 px-2 py-0.5 text-[#00D09C]">
                      {activeShowcase.mobileBadge}
                    </span>
                  </div>
                  <p className="mt-3 font-sans text-[11px] font-medium leading-relaxed text-white tabular-nums">
                    {activeShowcase.mobileHighlight}
                  </p>
                  <Link
                    to={activeShowcase.to}
                    className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-[#00D09C] px-3.5 py-2 font-sans text-[12px] font-semibold text-[#12131A] hover:bg-[#3CE5BA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00D09C]"
                  >
                    {activeShowcase.mobileAction}
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </div>

            {/* Sticky-Left / Scrolling-Right Vibrant Feature Cards */}
            <div className="mt-32 grid gap-12 lg:grid-cols-12 lg:gap-16">
              <div className="lg:sticky lg:top-[32vh] lg:col-span-5 lg:self-start">
                <h2 className="text-left font-display text-[clamp(32px,3.6vw,44px)] font-semibold leading-[1.15] tracking-[-0.025em] text-[#FFFFFF]">
                  Lost &amp; found,
                  <br />
                  made simple.
                </h2>
                <p className="mt-5 max-w-md font-sans text-[15.5px] font-normal leading-[1.55] text-[#9CA3AF]">
                  Less searching. More finding. All in one platform.
                </p>
                <div className="mt-7">
                  <Link
                    to={user ? '/dashboard' : '/register'}
                    className="inline-flex items-center gap-2 rounded-full bg-[#00D09C] px-6 py-2.5 font-sans text-[14px] font-semibold tracking-[-0.01em] text-[#12131A] transition hover:bg-[#3CE5BA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00D09C]"
                  >
                    {user ? 'Open workspace' : 'Get started'}
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>
              </div>

              <div className="space-y-12 lg:col-span-7">
                {/* 1. Indigo-Violet Card (#5D6BFF) */}
                <div className="simple-card space-y-4">
                  <div className="overflow-hidden rounded-3xl bg-[#5D6BFF] px-8 pt-8 pb-0 shadow-2xl sm:px-10 sm:pt-10">
                    <div className="mx-auto max-w-[300px]">
                      <div
                        className="simple-card-phone rounded-t-[28px] border border-b-0 border-white/15 bg-[#0B0D12] p-5 font-sans text-[11px] text-white tabular-nums shadow-2xl"
                        aria-hidden="true"
                      >
                        <span className="mx-auto mb-3 block h-1 w-9 rounded-full bg-white/20" />
                        <p className="font-mono text-[10.5px] font-semibold text-[#00D09C]">
                          ACTIVE CAMPUS FEED
                        </p>
                        <div className="mt-3 space-y-2">
                          <div className="rounded-lg bg-[#161B26] p-2.5">
                            <p className="font-semibold">Sony Headphones</p>
                            <p className="text-slate-300">Main Library · Found</p>
                          </div>
                          <div className="rounded-lg bg-[#161B26] p-2.5">
                            <p className="font-semibold">Bellroy Wallet</p>
                            <p className="text-slate-300">Student Center · Verified</p>
                          </div>
                          <div className="rounded-lg bg-[#161B26] p-2.5">
                            <p className="font-semibold">Casio fx-991EX</p>
                            <p className="text-slate-300">Engineering · Active</p>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className="px-1">
                    <h3 className="font-display text-[21px] font-semibold tracking-[-0.015em] text-[#FFFFFF]">
                      Monitor campus reports in real time
                    </h3>
                    <Link
                      to="/explore"
                      className="mt-1.5 inline-flex items-center gap-1 font-sans text-[13.5px] font-medium text-[#00D09C] transition hover:text-[#3CE5BA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00D09C] rounded"
                    >
                      Explore active items
                      <ChevronRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  </div>
                </div>

                {/* 2. Lime-Green Card (#A3C962) */}
                <div className="simple-card space-y-4">
                  <div className="overflow-hidden rounded-3xl bg-[#A3C962] px-8 pt-8 pb-0 shadow-2xl sm:px-10 sm:pt-10">
                    <div className="mx-auto max-w-[300px]">
                      <div
                        className="simple-card-phone rounded-t-[28px] border border-b-0 border-white/15 bg-[#0B0D12] p-5 font-sans text-[11px] text-white tabular-nums shadow-2xl"
                        aria-hidden="true"
                      >
                        <span className="mx-auto mb-3 block h-1 w-9 rounded-full bg-white/20" />
                        <p className="font-mono text-[10.5px] font-semibold text-[#A3C962]">
                          CONFIDENTIAL CHECK
                        </p>
                        <div className="mt-3 space-y-2.5">
                          <div className="rounded-lg bg-[#161B26] p-2.5">
                            <p className="text-slate-300">Prompt 1 · Sealed</p>
                            <p className="mt-0.5 font-semibold text-white">
                              Sticker inside mesh pocket?
                            </p>
                          </div>
                          <div className="rounded-lg border border-[#00D09C]/40 bg-[#0F241F] p-2.5 text-[#71DFBD]">
                            <p className="font-semibold">Semantic Match ✓</p>
                            <p className="text-[10px]">Auto-approved · Zero secrets leaked</p>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className="px-1">
                    <h3 className="font-display text-[21px] font-semibold tracking-[-0.015em] text-[#FFFFFF]">
                      Smart semantic verification
                    </h3>
                    <Link
                      to="/claims"
                      className="mt-1.5 inline-flex items-center gap-1 font-sans text-[13.5px] font-medium text-[#00D09C] transition hover:text-[#3CE5BA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00D09C] rounded"
                    >
                      See how claims work
                      <ChevronRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  </div>
                </div>

                {/* 3. Mint-Emerald Card (#00D09C) */}
                <div className="simple-card space-y-4">
                  <div className="overflow-hidden rounded-3xl bg-[#00D09C] px-8 pt-8 pb-0 shadow-2xl sm:px-10 sm:pt-10">
                    <div className="mx-auto max-w-[300px]">
                      <div
                        className="simple-card-phone rounded-t-[28px] border border-b-0 border-white/15 bg-[#0B0D12] p-5 font-sans text-[11px] text-white tabular-nums shadow-2xl"
                        aria-hidden="true"
                      >
                        <span className="mx-auto mb-3 block h-1 w-9 rounded-full bg-white/20" />
                        <p className="font-mono text-[10.5px] font-semibold text-[#00D09C]">
                          SINGLE-USE CODE
                        </p>
                        <div className="mt-3 space-y-2.5">
                          <div className="rounded-lg bg-[#161B26] p-3 text-center">
                            <p className="font-mono text-lg font-bold tracking-widest text-[#00D09C] tabular-nums">
                              R8K2-N4P9
                            </p>
                            <p className="mt-0.5 text-[10px] text-slate-300">Main Library Desk</p>
                          </div>
                          <div className="flex items-center justify-center gap-1.5 rounded-full bg-[#00D09C] px-3 py-1.5 font-sans text-[11px] font-semibold text-[#12131A]">
                            <MessageCircle className="h-3.5 w-3.5" />
                            WhatsApp Meetup Ready
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className="px-1">
                    <h3 className="font-display text-[21px] font-semibold tracking-[-0.015em] text-[#FFFFFF]">
                      Instant verified handover
                    </h3>
                    <Link
                      to="/recovery"
                      className="mt-1.5 inline-flex items-center gap-1 font-sans text-[13.5px] font-medium text-[#00D09C] transition hover:text-[#3CE5BA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00D09C] rounded"
                    >
                      Open recovery desk
                      <ChevronRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 6. Unified Pinned 3D Z-Axis Fly-Through, Text-Split Inversion & Logo Emergence */}
        <section
          ref={trustFinaleRef}
          className="trust-finale-section relative bg-white text-[#12131A]"
        >
          {/* Centered Split Headline */}
          <div className="trust-center-headline">
            <h2 className="mx-auto flex flex-wrap items-center justify-center gap-x-3 text-center font-display text-[clamp(32px,4vw,52px)] font-semibold leading-[1.15] tracking-[-0.025em] tabular-nums">
              <span ref={leftSplitRef} className="inline-block will-change-transform">
                Trusted by <span ref={communityCounterRef}>12,480</span>+
              </span>
              <span ref={rightSplitRef} className="inline-block will-change-transform">
                Campus Members
              </span>
            </h2>
            <p
              ref={trustSubRef}
              className="mx-auto mt-3 max-w-xl text-center font-sans text-[15px] font-normal text-[#7C7E8C]"
            >
              Verified students, faculty &amp; security teams recovering belongings daily.
            </p>
          </div>

          {/* 3-Wave Staggered Z-Depth Perimeter Cloud */}
          <div className="trust-cloud-stage">
            {TESTIMONIAL_CLOUD_CARDS.map((card) => (
              <article
                key={card.name}
                data-wave={card.wave}
                data-dx={card.dx}
                data-dy={card.dy}
                className={`trust-card rounded-2xl border border-border bg-white p-4 text-left text-[#12131A] shadow-[0_14px_34px_rgba(29,43,47,0.08)] will-change-transform ${card.posClass}`}
              >
                <p className="font-sans text-[13.5px] font-normal leading-[1.5] text-[#44475B]">
                  “{card.quote}”
                </p>
                <div className="mt-3 border-t border-border pt-2">
                  <p className="font-sans text-[12.5px] font-semibold text-[#12131A]">
                    {card.name}
                  </p>
                  <p className="font-sans text-[11px] font-normal text-[#7C7E8C]">{card.role}</p>
                </div>
              </article>
            ))}
          </div>

          {/* Dark Inversion Emblem Emergence & Finale CTA */}
          <div className="trust-finale-emblem-layer">
            <div className="trust-emblem-anchor">
              <div
                ref={logoGlowHaloRef}
                aria-hidden="true"
                className="logo-aura-pulse pointer-events-none absolute h-72 w-72 rounded-full blur-2xl will-change-transform"
                style={{
                  background:
                    'radial-gradient(circle, rgba(201,164,92,0.42) 0%, rgba(124,58,237,0.34) 38%, rgba(0,208,156,0.28) 68%, transparent 84%)'
                }}
              />
              <div
                ref={logoGlowEmblemRef}
                className="relative flex h-28 w-28 items-center justify-center rounded-full border border-white/20 bg-[#0B0D12]/90 shadow-[0_0_54px_rgba(201,164,92,0.32)] will-change-transform"
              >
                <img
                  src="/campus-logo.png"
                  alt="RECLAIM prism-keyhole emblem"
                  className="h-16 w-16 object-contain"
                />
              </div>
            </div>

            <div className="trust-copy-anchor">
              <div ref={finaleCopyRef} className="logo-glow-copy text-center">
                <h2 className="mx-auto font-display text-[clamp(28px,3.5vw,44px)] font-semibold leading-[1.2] tracking-[-0.025em] text-[#FFFFFF]">
                  No friction, no guesswork. <br />
                  Just RECLAIM.
                </h2>
                <p className="mx-auto mt-4 max-w-xl font-sans text-[15px] font-normal text-[#9CA3AF]">
                  Built for fast matches, confidential ownership proof, and trusted campus handovers.
                </p>
                <div className="mt-8 flex justify-center">
                  <Link
                    to={user ? '/dashboard' : '/register'}
                    className="home-cta pointer-events-auto font-sans text-[14px] font-semibold text-[#12131A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00D09C]"
                  >
                    Start now
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 8. Phase 3 — Dark 3-Card Ecosystem Showcase */}
        <section data-theme="dark" className="bg-[#0B0D12] py-24 text-white">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <h2 className="home-heading font-display text-[clamp(30px,3.6vw,44px)] font-semibold leading-[1.15] tracking-[-0.025em] text-[#FFFFFF] gsap-reveal">
              More from the RECLAIM platform
            </h2>
            <div className="mt-14 grid gap-6 md:grid-cols-3">
              {ECOSYSTEM_CARDS.map((card) => (
                <Link
                  key={card.title}
                  to={card.to}
                  onMouseMove={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    e.currentTarget.style.setProperty('--mx', `${e.clientX - rect.left}px`);
                    e.currentTarget.style.setProperty('--my', `${e.clientY - rect.top}px`);
                  }}
                  className="ecosystem-card flex flex-col justify-between rounded-3xl border border-white/15 bg-[#121620] p-8 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00D09C]"
                >
                  <div>
                    <span
                      className={`block font-display text-[56px] font-bold leading-none tracking-[-0.03em] tabular-nums ${card.accent}`}
                    >
                      {card.mark}
                    </span>
                    <span className="mt-4 block font-mono text-[10.5px] font-medium tracking-widest text-slate-400">
                      {card.tag}
                    </span>
                    <h3 className="mt-2 font-display text-[21px] font-semibold tracking-[-0.015em] text-[#FFFFFF]">
                      {card.title}
                    </h3>
                    <p className="mt-3 font-sans text-[13.5px] font-normal leading-[1.5] text-[#9CA3AF]">
                      {card.description}
                    </p>
                  </div>
                  <span
                    className={`mt-8 inline-flex items-center gap-1.5 font-sans text-[13.5px] font-medium ${card.accent}`}
                  >
                    {card.cta}
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* 9. Phase 3 — Infinite Horizontal Visual Marquee */}
        <section data-theme="light" className="overflow-hidden bg-white py-20 sm:py-24">
          <div className="mx-auto max-w-4xl px-4 text-center sm:px-6 lg:px-8 gsap-reveal">
            <h2 className="home-heading font-display text-[clamp(30px,3.6vw,44px)] font-semibold leading-[1.15] tracking-[-0.025em] text-[#12131A]">
              Recovery simplified, across every zone
            </h2>
            <p className="mt-3 font-sans text-[16px] font-normal text-[#6B7280]">
              Explore how belongings move from report intake to verified return across campus.
            </p>
            <div className="mt-6">
              <Link
                to="/explore"
                className="inline-flex items-center gap-2 rounded-full border border-border bg-white px-6 py-2.5 font-sans text-[14px] font-semibold text-[#12131A] transition hover:border-[#00D09C] hover:bg-[#EBF9F5] focus-ring"
              >
                Browse Campus Feed
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>

          <div className="zone-marquee mt-14 overflow-hidden py-4">
            <div className="zone-marquee-track flex w-max gap-5">
              {[0, 1].map((dup) => (
                <div key={dup} className="flex shrink-0 gap-5 pr-5" aria-hidden={dup === 1}>
                  {MARQUEE_CARDS.map((card) => (
                    <div
                      key={`${dup}-${card.zone}`}
                      className={`flex w-64 shrink-0 flex-col justify-between rounded-3xl p-6 shadow-sm transition-transform duration-300 hover:-translate-y-2 hover:rotate-0 ${card.bgClass} ${card.tiltClass}`}
                    >
                      <div>
                        <span className="font-mono text-[10.5px] font-medium uppercase tracking-widest opacity-80">
                          {card.zone}
                        </span>
                        <h3 className="mt-2 font-display text-[23px] font-bold leading-[1.12] tracking-[-0.02em]">
                          {card.headline}
                        </h3>
                      </div>
                      <p className="mt-6 font-sans text-[12px] font-semibold opacity-90">
                        {card.stat}
                      </p>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
    </PublicLayout>
  );
}
