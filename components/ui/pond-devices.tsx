"use client";

import { Card, CardHeader, CardList } from "@/components/ui/card";
import { formatRange, formatValue, METRICS } from "@/lib/pond";
import { usePond } from "@/lib/pond-store";
import { cn } from "@/lib/utils";

type Tone = "success" | "warning" | "danger" | "neutral";

type Device = {
  name: string;
  detail: string;
  specs: ReadonlyArray<readonly [label: string, value: string]>;
  status: string;
  tone: Tone;
};

const TONES: Record<Tone, string> = {
  success: "bg-tone-success-soft text-tone-success-ink",
  warning: "bg-tone-warning-soft text-tone-warning-ink",
  danger: "bg-tone-danger-soft text-tone-danger-ink",
  neutral: "bg-subtle text-ink-secondary",
};

function Group({ description, devices, title }: { description: string; devices: Device[]; title: string }) {
  return (
    <Card>
      <CardHeader description={description} title={title} />
      <CardList className="flex-1">
        {devices.map((device) => (
          <li className="flex flex-col gap-3 p-4" key={device.name}>
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 flex-col gap-0.5">
                <span className="text-ui font-medium text-ink-primary">{device.name}</span>
                <span className="text-caption text-ink-secondary">{device.detail}</span>
              </div>
              <span className={cn("shrink-0 rounded-full px-2 py-0.5 text-caption", TONES[device.tone])}>
                {device.status}
              </span>
            </div>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-3">
              {device.specs.map(([label, value]) => (
                <div className="flex flex-col" key={label}>
                  <dt className="text-caption text-ink-secondary">{label}</dt>
                  <dd className="text-ui tabular-nums">{value}</dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </CardList>
    </Card>
  );
}

export default function PondDevices() {
  const pond = usePond();
  const latest = pond?.readings.at(-1);
  if (!pond || !latest) return <p className="text-ink-secondary">Connecting to the simulated buoy…</p>;

  const probes: Record<string, string> = {
    ph: "Glass bulb probe, pointing straight down",
    tds: "Dissolved solids probe",
    turbidity: "Water clarity probe",
  };

  const sensors: Device[] = [
    ...METRICS.map((metric): Device => {
      const problem = pond.problems[metric.key];
      return {
        name: `${metric.label} sensor`,
        detail: probes[metric.key],
        specs: [
          ["Latest", formatValue(metric, latest[metric.key])],
          ["Normal", formatRange(metric)],
          ["Position", "10–20 cm deep"],
        ],
        status: problem ? "Abnormal" : "Normal",
        tone: problem ? "warning" : "success",
      };
    }),
    {
      name: "Temperature sensor",
      detail: "DS18B20 water temperature probe",
      specs: [
        ["Latest", "No data"],
        ["Position", "10–20 cm deep"],
      ],
      status: "Not on dashboard yet",
      tone: "neutral",
    },
  ];

  const motor = pond.stopped ? "Emergency stopped" : pond.aerator ? "Running" : "Off";
  const system: Device[] = [
    {
      name: "AquaGuard buoy",
      detail: "Solar-powered floating buoy",
      specs: [
        ["Size", "Ø 280 mm"],
        ["Sensor legs", "4, set 90° apart"],
        ["Data", "Simulated"],
      ],
      status: "Demo",
      tone: "neutral",
    },
    {
      name: "Controller",
      detail: "Reads the sensors, sends data and controls the aerator",
      specs: [
        ["Board", "ESP32"],
        ["Converter", "ADS1115"],
        ["Network", "Wi-Fi"],
      ],
      status: "Demo",
      tone: "neutral",
    },
    {
      name: "Aerator motor",
      detail: "Switched on only after passing the safety rules",
      specs: [
        ["Mode", pond.mode === "auto" ? "Auto" : "Manual"],
        ["Emergency stop", pond.stopped ? "Pressed" : "Released"],
        ["Control", "Overview page"],
      ],
      status: motor,
      tone: pond.stopped ? "danger" : pond.aerator ? "success" : "neutral",
    },
    {
      name: "Power",
      detail: "Solar charging with a battery for the night",
      specs: [
        ["Panel", "10 W"],
        ["Battery", "18650 with BMS"],
        ["Charge level", "Not measured"],
      ],
      status: "Not tested yet",
      tone: "neutral",
    },
    {
      name: "Treatment unit",
      detail: "Electrocoagulation, a separate experiment in a tank with no fish",
      specs: [
        ["Electrodes", "Two iron plates"],
        ["Plate size", "5 × 10 cm"],
        ["Gap", "1.5 cm"],
      ],
      status: "Not connected",
      tone: "neutral",
    },
  ];

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Group description="The buoy and the hardware inside it" devices={system} title="System" />
      <Group description="Simulated readings, updated every 2 seconds" devices={sensors} title="Sensors" />
    </div>
  );
}
