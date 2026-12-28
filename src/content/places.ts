/** The places on the home page island. Each one stands for a real project. */
export interface Place {
  id: string;
  /** Short name on the pin and the place list. */
  name: string;
  title: string;
  line: string;
  href: string;
  linkLabel: string;
  /** Position on the island, x to the right and z towards the viewer. */
  at: [number, number];
  /** Height of the pin above the ground. */
  pin: number;
  /** How close the camera comes, and from which side (radians). */
  dist: number;
  az: number;
}

export const places: Place[] = [
  {
    id: "eeg",
    name: "Migraine EEG",
    title: "Reading migraines from brainwaves",
    line: "My thesis explores a wearable that reads EEG and answers with sound, in the calm 8 to 12 Hz alpha range.",
    href: "/projects/eeg-migraine",
    linkLabel: "Read the thesis project",
    at: [-6.2, -1.6],
    pin: 3.6,
    dist: 15,
    az: 0.25,
  },
  {
    id: "paddy",
    name: "Smart paddy",
    title: "Rice fields that call for water",
    line: "Sensors in the paddy measure the water and pass it from node to node by LoRa radio. The pump waits if rain is on the way.",
    href: "/projects/awd-irrigation",
    linkLabel: "See how the field works",
    at: [-9, 6.4],
    pin: 2.6,
    dist: 16,
    az: -0.15,
  },
  {
    id: "biotherax",
    name: "BioTheraX",
    title: "Choosing breast cancer treatment",
    line: "A model that learns from 1,282 patients in the METABRIC dataset and shows the reasons behind each prediction.",
    href: "/projects/biotherax",
    linkLabel: "Read the research",
    at: [-5.4, -9],
    pin: 4.2,
    dist: 17,
    az: 0.3,
  },
  {
    id: "pipeline",
    name: "Data pipeline",
    title: "Listings in, clean data out",
    line: "Airflow collects real estate listings from Finn.no, removes duplicates and stores them in MongoDB.",
    href: "/projects/data-pipeline",
    linkLabel: "Open the pipeline",
    at: [-13, -3.4],
    pin: 3.2,
    dist: 15,
    az: -0.1,
  },
  {
    id: "cataract",
    name: "Cataract check",
    title: "An eye test in two steps",
    line: "The first model finds a cataract. The second grades it as mature or immature.",
    href: "/projects/cascading-cataract-detection",
    linkLabel: "Open the project",
    at: [5.6, -8.4],
    pin: 3.9,
    dist: 15,
    az: 0.1,
  },
  {
    id: "finor",
    name: "FinorAsset",
    title: "Your money on one page",
    line: "Bank accounts, investments, debts and budgets in one private app.",
    href: "/projects/finor-asset",
    linkLabel: "Open FinorAsset",
    at: [12.2, -4.2],
    pin: 3.4,
    dist: 14,
    az: 0.45,
  },
  {
    id: "maple",
    name: "Maple House",
    title: "Running a home for older people",
    line: "Health records, rooms, meals and doctor visits, with a separate view for each of six roles.",
    href: "/projects/maple-house",
    linkLabel: "Visit Maple House",
    at: [6.4, -1],
    pin: 3.6,
    dist: 15,
    az: 0.4,
  },
  {
    id: "shombhar",
    name: "Shombhar",
    title: "Farmers sell straight to buyers",
    line: "A market with live bidding and order tracking, without the middlemen.",
    href: "/projects/shombhar",
    linkLabel: "Walk into the market",
    at: [11.4, 3.6],
    pin: 2.5,
    dist: 14,
    az: 0.35,
  },
  {
    id: "durjog",
    name: "Durjog Prohori",
    title: "Help when the water rises",
    line: "People send an SOS with their location. Responders and NGOs see it on a live map.",
    href: "/projects/durjog-prohori",
    linkLabel: "See the platform",
    at: [4.4, 8.4],
    pin: 3.3,
    dist: 15,
    az: 0.05,
  },
  {
    id: "app4arc",
    name: "App4Arc",
    title: "My own small app company",
    line: "ClipoMac, TaboMac and Snipo: small apps that each do one job.",
    href: "https://app4arc.mahmudulmashrafe.com",
    linkLabel: "Visit App4Arc",
    at: [12.4, 8.6],
    pin: 3,
    dist: 14,
    az: 0.3,
  },
];
