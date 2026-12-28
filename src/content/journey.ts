/** The stops on the home page river, in the order they are reached. */
export interface Stop {
  id: string;
  /** Shown as numbers standing in the river, and on the side rail. */
  year?: string;
  rail: string;
  title: string;
  line: string;
  /** Side of the river the place stands on: 1 is right, -1 is left. */
  side: 1 | -1;
  links?: { label: string; href: string }[];
  demo?: { id: "eeg" | "paddy" | "patients"; label: string };
}

export const stops: Stop[] = [
  { id: "home", rail: "Start", title: "Mahmudul Mashrafe", line: "It began with a small boat. Sail down the river and see where it took me.", side: 1 },
  {
    id: "school", year: "2017", rail: "School", side: 1,
    title: "School",
    line: "Nawab Habibullah Model School & College. I took science and finished with a perfect 5.00.",
  },
  {
    id: "college", year: "2019", rail: "College", side: -1,
    title: "College, and another 5.00",
    line: "Science again, at Jatir Janak Bangabandhu Sheikh Mujibur Rahman Govt. College.",
  },
  {
    id: "university", year: "2022", rail: "University", side: 1,
    title: "University, and a bigger boat",
    line: "Computer Science and Engineering at United International University, with a major in Data Science.",
  },
  {
    id: "building", rail: "First builds", side: -1,
    title: "I learned by building",
    line: "A farmers’ market, a home for older people and a flood rescue service, all in code.",
    links: [
      { label: "Shombhar", href: "/projects/shombhar" },
      { label: "Maple House", href: "/projects/maple-house" },
      { label: "Durjog Prohori", href: "/projects/durjog-prohori" },
    ],
  },
  {
    id: "teaching", year: "2024", rail: "Teaching", side: 1,
    title: "Then I helped others start",
    line: "As an Undergraduate Assistant I sat with students in the programming lab while they wrote their early programs.",
  },
  {
    id: "research", rail: "Rice fields", side: -1,
    title: "Research in the rice fields",
    line: "Sensors in the paddy pass the water level along by radio, and the pump waits when rain is coming.",
    links: [{ label: "Read the project", href: "/projects/awd-irrigation" }],
    demo: { id: "paddy", label: "Run the pump" },
  },
  {
    id: "thesis", rail: "Thesis", side: 1,
    title: "Research you can hear",
    line: "My thesis explores a wearable that reads brainwaves and answers a migraine with sound.",
    links: [{ label: "Read the thesis", href: "/projects/eeg-migraine" }],
    demo: { id: "eeg", label: "Hear the beat" },
  },
  {
    id: "biotherax", rail: "BioTheraX", side: -1,
    title: "Research that explains itself",
    line: "BioTheraX studies breast cancer treatment data and shows the reasons behind each prediction.",
    links: [{ label: "Read the research", href: "/projects/biotherax" }],
    demo: { id: "patients", label: "Guess its score" },
  },
  {
    id: "experience", year: "2026", rail: "bdjobs", side: 1,
    title: "The city, and a job at bdjobs.com",
    line: "I’m a Junior Product Analyst, working out what people need when they look for work. I graduated the same year with a CGPA of 3.95.",
  },
  {
    id: "app4arc", rail: "App4Arc", side: -1,
    title: "And a company of my own",
    line: "App4Arc makes small apps that each do one job: ClipoMac, TaboMac and Snipo.",
    links: [{ label: "Visit App4Arc", href: "https://app4arc.mahmudulmashrafe.com" }],
  },
  { id: "contact", rail: "Next", title: "Where to next?", line: "The river meets the sea here. If you have a role, a research idea or an app in mind, come aboard.", side: 1 },
];
