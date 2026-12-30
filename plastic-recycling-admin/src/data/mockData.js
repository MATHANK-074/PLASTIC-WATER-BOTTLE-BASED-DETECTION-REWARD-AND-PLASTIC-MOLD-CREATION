/**
 * Clearly identified SAMPLE / DEMO data for the ECO ADMIN UI foundation.
 * No live backend or database is connected in this phase.
 */

export const KPI_METRICS = [
  {
    id: "users",
    label: "Total Registered Users",
    value: 1482,
    format: "number",
    change: "+12.4%",
    trend: "up",
    helper: "Sample demo metric",
  },
  {
    id: "bottles",
    label: "Total Bottles Collected",
    value: 28640,
    format: "number",
    change: "+18.2%",
    trend: "up",
    helper: "Sample demo metric",
  },
  {
    id: "weight",
    label: "Total Plastic Weight (KG)",
    value: 572.8,
    format: "weight",
    change: "+15.6%",
    trend: "up",
    helper: "Sample demo metric",
  },
  {
    id: "rewards",
    label: "Total Rewards Distributed (₹)",
    value: 27410,
    format: "currency",
    change: "+9.8%",
    trend: "up",
    helper: "Sample demo metric",
  },
  {
    id: "machines",
    label: "Active Machines",
    value: "6 / 8",
    format: "raw",
    change: "75% online",
    trend: "neutral",
    helper: "Sample demo metric",
  },
  {
    id: "pending",
    label: "Pending Payments",
    value: 1230,
    format: "currency",
    change: "14 requests",
    trend: "neutral",
    helper: "Sample demo metric",
  },
];

export const COLLECTION_TRENDS = {
  daily: [
    { label: "Mon", bottles: 620, weightKg: 12.4 },
    { label: "Tue", bottles: 740, weightKg: 14.8 },
    { label: "Wed", bottles: 690, weightKg: 13.8 },
    { label: "Thu", bottles: 850, weightKg: 17.0 },
    { label: "Fri", bottles: 920, weightKg: 18.4 },
    { label: "Sat", bottles: 1180, weightKg: 23.6 },
    { label: "Sun", bottles: 1040, weightKg: 20.8 },
  ],
  weekly: [
    { label: "Week 1", bottles: 4200, weightKg: 84.0 },
    { label: "Week 2", bottles: 4850, weightKg: 97.0 },
    { label: "Week 3", bottles: 5120, weightKg: 102.4 },
    { label: "Week 4", bottles: 6040, weightKg: 120.8 },
  ],
  monthly: [
    { label: "Jul", bottles: 16200, weightKg: 324.0 },
    { label: "Aug", bottles: 18900, weightKg: 378.0 },
    { label: "Sep", bottles: 21400, weightKg: 428.0 },
    { label: "Oct", bottles: 24100, weightKg: 482.0 },
    { label: "Nov", bottles: 26300, weightKg: 526.0 },
    { label: "Dec", bottles: 28640, weightKg: 572.8 },
  ],
};

export const PLASTIC_BY_MACHINE = [
  { machineId: "RVM-001", location: "Central Mall", weightKg: 128.4 },
  { machineId: "RVM-002", location: "Metro Hub", weightKg: 104.2 },
  { machineId: "RVM-003", location: "Tech Park", weightKg: 96.8 },
  { machineId: "RVM-004", location: "University Gate", weightKg: 88.5 },
  { machineId: "RVM-005", location: "City Station", weightKg: 84.1 },
  { machineId: "RVM-006", location: "Green Plaza", weightKg: 70.8 },
];

export const MONTHLY_REWARD_DISTRIBUTION = [
  { month: "Jul", distributed: 15800, pending: 400 },
  { month: "Aug", distributed: 18200, pending: 700 },
  { month: "Sep", distributed: 20650, pending: 750 },
  { month: "Oct", distributed: 23200, pending: 900 },
  { month: "Nov", distributed: 25180, pending: 1120 },
  { month: "Dec", distributed: 27410, pending: 1230 },
];

export const COLLECTION_ACTIVITY_OVERVIEW = [
  { name: "Accepted PET", value: 82, color: "#059669" },
  { name: "Pending Verification", value: 11, color: "#D97706" },
  { name: "Rejected / Non-PET", value: 7, color: "#94A3B8" },
];

export const MACHINE_STATUS_LIST = [
  {
    id: "RVM-001",
    name: "Central Mall Atrium",
    status: "Online",
    capacityPct: 68,
    lastPing: "1 min ago",
  },
  {
    id: "RVM-002",
    name: "Metro Hub Concourse",
    status: "Online",
    capacityPct: 82,
    lastPing: "2 mins ago",
  },
  {
    id: "RVM-003",
    name: "Tech Park Gate B",
    status: "Online",
    capacityPct: 44,
    lastPing: "Just now",
  },
  {
    id: "RVM-004",
    name: "University Campus",
    status: "Maintenance",
    capacityPct: 95,
    lastPing: "24 mins ago",
  },
  {
    id: "RVM-005",
    name: "City Railway Station",
    status: "Online",
    capacityPct: 57,
    lastPing: "3 mins ago",
  },
  {
    id: "RVM-006",
    name: "Green Plaza West",
    status: "Offline",
    capacityPct: 30,
    lastPing: "2 hrs ago",
  },
];

export const RECENT_TRANSACTIONS = [
  {
    id: "TXN-DEMO-9012",
    maskedMobile: "******4821",
    machineId: "RVM-001",
    bottleQty: 5,
    plasticWeightKg: 0.1,
    rewardAmount: 5,
    date: "2026-12-04 16:12",
    status: "Completed",
  },
  {
    id: "TXN-DEMO-9011",
    maskedMobile: "******9104",
    machineId: "RVM-003",
    bottleQty: 3,
    plasticWeightKg: 0.06,
    rewardAmount: 3,
    date: "2026-12-04 15:58",
    status: "Pending",
  },
  {
    id: "TXN-DEMO-9010",
    maskedMobile: "******3378",
    machineId: "RVM-002",
    bottleQty: 8,
    plasticWeightKg: 0.16,
    rewardAmount: 8,
    date: "2026-12-04 15:40",
    status: "Completed",
  },
  {
    id: "TXN-DEMO-9009",
    maskedMobile: "******7745",
    machineId: "RVM-005",
    bottleQty: 2,
    plasticWeightKg: 0.04,
    rewardAmount: 2,
    date: "2026-12-04 15:19",
    status: "Pending",
  },
  {
    id: "TXN-DEMO-9008",
    maskedMobile: "******6290",
    machineId: "RVM-001",
    bottleQty: 10,
    plasticWeightKg: 0.2,
    rewardAmount: 10,
    date: "2026-12-04 14:52",
    status: "Completed",
  },
  {
    id: "TXN-DEMO-9007",
    maskedMobile: "******1503",
    machineId: "RVM-004",
    bottleQty: 1,
    plasticWeightKg: 0.02,
    rewardAmount: 1,
    date: "2026-12-04 14:25",
    status: "Failed",
  },
  {
    id: "TXN-DEMO-9006",
    maskedMobile: "******8412",
    machineId: "RVM-003",
    bottleQty: 6,
    plasticWeightKg: 0.12,
    rewardAmount: 6,
    date: "2026-12-04 13:55",
    status: "Completed",
  },
];

export const SAMPLE_NOTIFICATIONS = [
  {
    id: "n1",
    title: "Bin capacity at 95% on RVM-004",
    time: "24 mins ago",
  },
  {
    id: "n2",
    title: "14 sample payout requests pending review",
    time: "1 hr ago",
  },
  {
    id: "n3",
    title: "RVM-006 went offline (demo alert)",
    time: "2 hrs ago",
  },
];
