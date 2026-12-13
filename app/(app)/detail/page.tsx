import type { Metadata } from "next";
import Image from "next/image";
import type { ReactNode } from "react";
import { Card, CardHeader, CardList, CardPanel } from "@/components/ui/card";
import { InfoIcon } from "@/components/ui/icons";
import PageHeader from "@/components/ui/page-header";

export const metadata: Metadata = { title: "Detail" };

type Row = { lead?: string; title: string; note: ReactNode; tag?: string };

const PROBLEM: Row[] = [
  {
    lead: "2× a day",
    title: "pH swings daily",
    note: "Phytoplankton shifts pH through the day, so measure before dawn and in the afternoon.",
    tag: "Dept. of Fisheries (2021)",
  },
  {
    lead: "Night",
    title: "Night is riskiest",
    note: "Dissolved oxygen drops at night, exactly when farmers can't easily check.",
    tag: "REO 8 (2022)",
  },
  {
    lead: "Late",
    title: "Too late to fix",
    note: "Small farmers measure occasionally, so their data misses changes across the day.",
    tag: "Problem statement",
  },
];

const SOLUTION: Row[] = [
  { lead: "Measure", title: "Measures nonstop", note: "pH, TDS and turbidity on a set schedule, day and night." },
  { lead: "Alert", title: "Phone alerts", note: "When a reading leaves its safe range or changes unusually fast." },
  { lead: "Act", title: "Responds itself", note: "Switches on the aerator motor, only after passing the safety rules." },
];

const CYCLE: Row[] = [
  { lead: "1", title: "Get commands", note: "Connects to the network and receives phone commands: Measure now or Emergency stop." },
  { lead: "2", title: "Measure and send", note: "On schedule, reads pH, TDS and turbidity and sends them to the phone." },
  { lead: "3", title: "Assess risk", note: "If abnormal, alerts the farmer. If normal, waits for the next cycle." },
  { lead: "4", title: "Safety rules passed?", note: "Yes: run the aerator. No: don't act, and explain why in the app." },
];

const AI: Row[] = [
  {
    lead: "Phase 1",
    title: "Rule-based",
    note: "Checks out-of-range values and rate of change, to prove the system, collect data and send alerts.",
  },
  {
    lead: "Phase 2",
    title: "Anomaly detection",
    note: "With enough data, try detecting anomalies and forecasting trends, with separate training and test sets.",
  },
  { lead: "Robotics", title: "ESP32 control", note: "Drives the aerator motor, with protection circuits and an emergency stop." },
];

const PHASES: Row[] = [
  {
    lead: "1",
    title: "System outline",
    note: "Before applying: build the system outline and a sensor-reading prototype with the parts available.",
    tag: "Evidence: photos, clips, real readings",
  },
  {
    lead: "2",
    title: "System testing",
    note: "After selection: continuity, accuracy, alerts and power load.",
    tag: "Evidence: data tables and graphs",
  },
  {
    lead: "3",
    title: "Treatment and AI",
    note: "Further research: test electrocoagulation in a fish-free tank, and train models once data exists.",
    tag: "Evidence: compared with a control",
  },
];

const RISKS: Row[] = [
  { title: "Not enough data for AI", note: "Start rule-based, with a clear data-collection plan." },
  { title: "No DO sensor", note: "Don't claim to predict DO until we have reference data." },
  { title: "Treatment leaves residues", note: "Test only in fish-free tanks, separate from the working prototype." },
  { title: "Over budget", note: "Build an MVP of monitoring and alerts first." },
  { title: "Water leaks or power faults", note: "Waterproof case, fuses, protection circuits and a safe-stop system." },
];

const PHOTOS = [
  { src: "buoy-solid", alt: "The assembled buoy", width: 1000, height: 1140 },
  { src: "buoy-clear", alt: "The buoy with a clear shell, showing boards and wiring", width: 1000, height: 1140 },
  { src: "buoy-exploded", alt: "Exploded view of the buoy", width: 840, height: 960 },
];

const STATS = [
  { value: "Ø 280 mm", label: "Round buoy" },
  { value: "10 W", label: "Solar panel on the lid" },
  { value: "4", label: "Sensor legs + treatment leg" },
];

function Section({ children, description, title }: { children: ReactNode; description: string; title: string }) {
  return (
    <Card>
      <CardHeader description={description} title={title} />
      {children}
    </Card>
  );
}

function Rows({ rows }: { rows: Row[] }) {
  return (
    <CardList className="flex-1">
      {rows.map((row) => (
        <li className="flex gap-3 px-4 py-3" key={row.title}>
          {row.lead && <span className="w-20 shrink-0 text-ui font-semibold text-ink-primary">{row.lead}</span>}
          <span className="flex min-w-0 flex-col gap-0.5">
            <span className="text-ui font-medium">{row.title}</span>
            <span className="text-caption text-ink-secondary">{row.note}</span>
            {row.tag && <span className="text-caption text-ink-secondary italic">{row.tag}</span>}
          </span>
        </li>
      ))}
    </CardList>
  );
}

export default function Page() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        description="A solar-powered smart buoy that monitors fish pond water quality and helps respond to risks"
        icon={<InfoIcon />}
        title="AquaGuard"
      />
      <p className="text-caption text-ink-secondary">
        Visionaries Pitching 2026 · Future of Food · AI &amp; Robotics · Team Uan Klom Arom Dee, Saint Gabriel&apos;s
        College
      </p>
      <a
        className="interactive pressable inline-flex h-10 w-fit items-center rounded-full bg-card px-4 text-ui font-medium shadow-custom hover:bg-raised"
        href="/docs/aquaguard-project-document.pdf"
        rel="noreferrer"
        target="_blank"
      >
        Read more (PDF)
      </a>

      <div className="grid gap-4 lg:grid-cols-2">
        <Section description="Water quality changes all day, but farmers only measure now and then" title="The problem">
          <Rows rows={PROBLEM} />
        </Section>
        <Section description="A floating buoy that measures, alerts and acts safely" title="The solution">
          <Rows rows={SOLUTION} />
        </Section>
      </div>

      <Section description="The real buoy, from our 3D model" title="The AquaGuard buoy">
        <CardPanel className="flex flex-col gap-4">
          <div className="grid gap-3 sm:grid-cols-3">
            {PHOTOS.map((photo) => (
              <div className="overflow-hidden rounded-xl bg-neutral-800" key={photo.src}>
                <Image
                  alt={photo.alt}
                  className="h-72 w-full object-contain p-2"
                  height={photo.height}
                  src={`/model3d/previews/${photo.src}.png`}
                  width={photo.width}
                />
              </div>
            ))}
          </div>
          <dl className="grid grid-cols-3 gap-3">
            {STATS.map((stat) => (
              <div className="flex flex-col-reverse" key={stat.label}>
                <dt className="text-caption text-ink-secondary">{stat.label}</dt>
                <dd className="text-2xl font-semibold">{stat.value}</dd>
              </div>
            ))}
          </dl>
        </CardPanel>
      </Section>

      <div className="grid gap-4 lg:grid-cols-2">
        <Section description="One cycle, from command to response" title="How it works">
          <Rows rows={CYCLE} />
        </Section>
        <Section description="Safety rules always override AI commands" title="The role of AI and robotics">
          <Rows rows={AI} />
          <p className="px-4 py-3 text-caption font-medium">
            We don&apos;t claim to measure or predict DO until we have a real DO sensor as a reference.
          </p>
        </Section>
        <Section description="Three phases to a provable prototype" title="Feasibility">
          <Rows rows={PHASES} />
        </Section>
        <Section description="We know the risks and have backups ready" title="Risks and backup plans">
          <Rows rows={RISKS} />
        </Section>
      </div>

      <Section description="Estimated prototype cost and MVP scope" title="Budget">
        <CardPanel className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-8">
          <p className="text-2xl font-semibold whitespace-nowrap">THB 2,600–4,700</p>
          <div className="flex flex-col gap-0.5">
            <p className="text-ui font-medium">MVP priority: monitoring and alerts.</p>
            <p className="text-caption text-ink-secondary">
              Aeration and electrocoagulation require separate validation. Original proposal estimate, not yet
              vendor-verified.
            </p>
          </div>
        </CardPanel>
      </Section>

      <p className="text-center font-semibold">
        Continuous water data helps farmers know sooner and respond in time.
      </p>
    </div>
  );
}
