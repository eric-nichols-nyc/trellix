import { ArrowUpRight } from "lucide-react";

const examples = [
  {
    label: "Plan a trip",
    prompt: "A weekend trip to Paris for a family of four",
    scene: (
      <>
        <rect fill="#ffa687" height="110" width="200" />
        <circle cx="142" cy="43" fill="#ffe8a4" r="29" />
        <path
          d="M0 69V46h21V36h13v12h22v12h83V42h19v13h17V34h25v76H0Z"
          fill="#dd7477"
        />
        <path
          d="M94 7h2l1 12q4 34 25 63h-13q-13-25-28 0H68q22-31 25-63Z"
          fill="#512753"
        />
        <path d="M86 38h18m-26 22h34" stroke="#512753" strokeWidth="4" />
        <path d="M0 72q33-24 63 0l61 6q46-27 76-14v46H0Z" fill="#75365b" />
      </>
    ),
  },
  {
    label: "Get moving",
    prompt:
      "Train for my first 5K with three short runs a week over eight weeks.",
    scene: (
      <>
        <rect fill="#71c3dc" height="110" width="200" />
        <circle cx="60" cy="31" fill="#fff6bb" r="20" />
        <path d="M0 66 78 20l31 30 31-40 60 61v39H0Z" fill="#3a7b87" />
        <path d="m110 49 30-39 24 25-19-9-7 11-5-5Z" fill="#ddf7f4" />
        <path d="M0 40q70 48 200 3v67H0Z" fill="#297360" />
        <path d="M80 110q117-41 12-52 137 6 34 52Z" fill="#e3cf85" />
        <path
          d="m21 75 19-48 19 48m-10 7 15-36 16 36m70-6 19-45 17 45Z"
          fill="#104850"
        />
      </>
    ),
  },
  {
    label: "Host a dinner",
    prompt: "Host a vegetarian dinner party for eight friends on Saturday.",
    scene: (
      <>
        <rect fill="#f4ad46" height="110" width="200" />
        <path
          d="M0 20h200M0 55h200M0 90h200M25 0v110M60 0v110M95 0v110M130 0v110M165 0v110"
          stroke="#ffca6c"
          strokeWidth="14"
        />
        <circle cx="104" cy="60" fill="#fff0de" r="53" />
        <circle cx="104" cy="60" fill="#f7c6a3" r="41" />
        <path
          d="M80 38l12 25m16-34-5 23m23-8-12 27"
          stroke="#347053"
          strokeWidth="20"
        />
        <path
          d="M77 54h3m14-21h4m17 20h4m2 17h-4"
          stroke="#d74727"
          strokeLinecap="round"
          strokeWidth="16"
        />
        <path
          d="M34 31v63M25 26v18h18V26m130 3v64m0-66-8 29h8"
          stroke="#763940"
          strokeWidth="5"
        />
      </>
    ),
  },
  {
    label: "Build an app",
    prompt: "Build a reading tracker with a personal library and yearly goals.",
    scene: (
      <>
        <rect fill="#a999ed" height="110" width="200" />
        <circle cx="27" cy="3" fill="#8176d8" r="50" />
        <circle cx="187" cy="71" fill="#d5b8fb" r="62" />
        <rect fill="#25224a" height="76" rx="7" width="112" x="44" y="12" />
        <rect fill="#403b72" height="61" rx="3" width="100" x="50" y="18" />
        <path
          d="m86 34-13 11 13 11m28-22 13 11-13 11m-10-28-9 34"
          fill="none"
          stroke="#92f0de"
          strokeWidth="5"
        />
        <path
          d="M34 85h132"
          stroke="#f3deff"
          strokeLinecap="round"
          strokeWidth="7"
        />
      </>
    ),
  },
];

export function PlanningExamples({
  choose,
}: {
  choose: (value: string) => void;
}) {
  return (
    <div className="mx-auto mt-10 w-full max-w-3xl sm:mt-14">
      <p className="mb-3 font-medium text-sm text-white/90">Try an example</p>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {examples.map(({ label, scene, prompt }) => (
          <button
            className="group relative isolate aspect-[1.85] overflow-hidden rounded-2xl bg-indigo-950 text-left shadow-md ring-1 ring-white/30 transition-transform hover:-translate-y-1 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white motion-reduce:transition-none"
            key={label}
            onClick={() => choose(prompt)}
            type="button"
          >
            <svg
              aria-hidden="true"
              className="absolute inset-0 size-full"
              preserveAspectRatio="xMidYMid slice"
              role="presentation"
              viewBox="0 0 200 110"
            >
              {scene}
            </svg>
            <span className="absolute inset-0 flex items-end justify-between bg-linear-to-t from-slate-950/95 via-slate-950/15 to-transparent p-3 font-semibold text-sm">
              {label}
              <ArrowUpRight aria-hidden className="size-4" />
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
